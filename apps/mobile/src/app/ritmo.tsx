import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaRitmo } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { LerETocar, OuvirEAchar } from '@/lib/ensino/exercicio-ritmo';
import { NIVEIS_RITMO, notaDoRitmo } from '@/lib/ensino/ler-ritmo';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Leitura de ritmo: seis exercícios que se fazem só com o dedo na tela. */
export default function TelaRitmo() {
  const router = useRouter();
  const { token } = useSessao();
  // Voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['ritmo', token, vez, nivel], queryFn: () => api.rodadaRitmo(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Ler ritmo'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Ler ritmo')}>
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

function Rodada({ rodada: { nivel, exercicios }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaRitmo; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [notas, setNotas] = useState<(number | null)[]>([]);
  const guardar = useGuardarPratica('ritmo', nivel);
  const ex = exercicios[notas.length];

  if (ex) {
    const etapa = notas.length;
    const ultimo = etapa + 1 === exercicios.length;
    const comum = {
      titulo: tr('Exercício {0} de {1}', etapa + 1, exercicios.length), ultimo,
      aoTerminar: (nota: number | null) => {
        const todas = [...notas, nota];
        const final = notaDoRitmo(todas);
        if (ultimo && final !== null) guardar.mutate(final);
        setNotas(todas);
      },
    };
    return (
      <>
        <BarraProgresso etapa={etapa} total={exercicios.length} />
        {etapa === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_RITMO[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_RITMO[nivel].explica)}</Texto>
          </View>
        )}
        {ex.tipo === 'ouvir' ? <OuvirEAchar key={ex.id} ex={ex} {...comum} /> : <LerETocar key={ex.id} ex={ex} {...comum} />}
      </>
    );
  }
  const nota = notaDoRitmo(notas) ?? 0;
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_RITMO[nivel].nome.toLowerCase())}>
        {(['tocar', 'ouvir'] as const).map((tipo) => {
          const dele = notaDoRitmo(notas.filter((_, i) => exercicios[i]!.tipo === tipo));
          return <Texto claro key={tipo}>{`${tipo === 'tocar' ? tr('Ler e tocar') : tr('Ouvir e achar')}: ${dele ?? tr('pulado')}`}</Texto>;
        })}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? tr('Firme igual a mim. E olha que eu sou um metrônomo.') : nota >= 70 ? tr('Boa leitura. Repita outro dia para firmar.') : tr('Conte em voz alta enquanto toca. A boca ensina a mão.')}
      </TicoDiz>
      <DepoisDaPratica tipo="ritmo" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
