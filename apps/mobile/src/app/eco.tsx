import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaEco } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { OuvirERepetir } from '@/lib/ensino/exercicio-ritmo';
import { NIVEIS_ECO, notaDoRitmo } from '@/lib/ensino/ler-ritmo';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Chamada e resposta: cinco ritmos para ouvir e repetir no tempo, com o dedo na tela ou a barra de espaço. */
export default function TelaEco() {
  const router = useRouter();
  const { token } = useSessao();
  // Voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['eco', token, vez, nivel], queryFn: () => api.rodadaEco(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Repetir o ritmo'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Repetir o ritmo')}>
          <Texto>{tr('Entre com seu e-mail para guardar as notas e subir de nível.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{tr('Não consegui montar a rodada. {0}', rodada.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, ritmos }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaEco; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [notas, setNotas] = useState<(number | null)[]>([]);
  const guardar = useGuardarPratica('eco', nivel);
  const ex = ritmos[notas.length];

  if (ex) {
    const etapa = notas.length;
    const ultimo = etapa + 1 === ritmos.length;
    const comum = {
      titulo: tr('Ritmo {0} de {1}', etapa + 1, ritmos.length), ultimo,
      aoTerminar: (nota: number | null) => {
        const todas = [...notas, nota];
        const final = notaDoRitmo(todas);
        if (ultimo && final !== null) guardar.mutate(final);
        setNotas(todas);
      },
    };
    return (
      <>
        <BarraProgresso etapa={etapa} total={ritmos.length} />
        {etapa === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_ECO[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_ECO[nivel].explica)}</Texto>
          </View>
        )}
        <OuvirERepetir key={ex.id} ex={ex} {...comum} />
      </>
    );
  }
  const nota = notaDoRitmo(notas) ?? 0;
  const certos = notas.filter((n) => n !== null && n >= 90).length;
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_ECO[nivel].nome.toLowerCase())}>
        <Texto claro>{certos === 0 ? tr('Nenhum ritmo saiu redondo, ainda.') : tr('{0} de {1} {2}.', certos, ritmos.length, certos === 1 ? tr('saiu redondo') : tr('saíram redondos'))}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? tr('Firme igual a mim. E olha que eu sou um metrônomo.') : nota >= 70 ? tr('Bom ouvido para o tempo. Repita outro dia para firmar.') : tr('Cante o ritmo com "tá" enquanto escuta e bata o que você cantou.')}
      </TicoDiz>
      <DepoisDaPratica tipo="eco" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
