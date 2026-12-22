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
      <Stack.Screen options={{ headerShown: true, title: 'Repetir o ritmo', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Repetir o ritmo">
          <Texto>Entre com seu e-mail para guardar as notas e subir de nível.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{`Não consegui montar a rodada. ${rodada.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => rodada.refetch()} />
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
      titulo: `Ritmo ${etapa + 1} de ${ritmos.length}`, ultimo,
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
            <Texto suave>{`${NIVEIS_ECO[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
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
      <Cartao destaque titulo={`Nota ${nota}, nível ${NIVEIS_ECO[nivel].nome.toLowerCase()}`}>
        <Texto claro>{certos === 0 ? 'Nenhum ritmo saiu redondo, ainda.' : `${certos} de ${ritmos.length} ${certos === 1 ? 'saiu redondo' : 'saíram redondos'}.`}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? 'Firme igual a mim. E olha que eu sou um metrônomo.' : nota >= 70 ? 'Bom ouvido para o tempo. Repita outro dia para firmar.' : 'Cante o ritmo com "tá" enquanto escuta e bata o que você cantou.'}
      </TicoDiz>
      <DepoisDaPratica tipo="eco" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
