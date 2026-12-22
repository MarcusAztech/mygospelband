import type { RodadaInversoes } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoInversao } from '@/lib/ensino/cartao-inversao';
import { notaDasTrocas } from '@/lib/ensino/inversoes';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Trocar de acorde no teclado sem pular: a cada troca, a posição mais perto. */
export default function TelaInversoes() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const [vez, setVez] = useState(0);
  const rodada = useQuery({ queryKey: ['inversoes', token, musicaId, cultoId], queryFn: () => api.rodadaInversoes(token!, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Acordes perto da mão', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Acordes perto da mão">
          <Texto>Entre com seu e-mail para treinar com os acordes das músicas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && !rodada.data && (
        <>
          <Aviso>{`Não consegui montar a rodada. ${rodada.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={vez} rodada={rodada.data} aoRepetir={() => setVez(vez + 1)} />}
    </Tela>
  );
}

function Rodada({ rodada: { sequencias }, aoRepetir }: { rodada: RodadaInversoes; aoRepetir: () => void }) {
  const [notas, setNotas] = useState<number[]>([]);
  const guardar = useGuardarPratica('inversoes');
  const trocas = sequencias.flatMap((sequencia) => sequencia.acordes.slice(1).map((_, passo) => ({ sequencia, passo })));
  const etapa = notas.length;
  const troca = trocas[etapa];
  if (troca) {
    const { sequencia, passo } = troca;
    return (
      <>
        <BarraProgresso etapa={etapa} total={trocas.length} />
        {etapa === 0 && <TicoDiz humor="sorrindo">As notas do acorde podem vir em qualquer ordem. Deixe parado o dedo que já está na nota certa e mexa só os outros.</TicoDiz>}
        <CartaoInversao key={etapa} sequencia={sequencia} passo={passo} titulo={sequencia.musica ?? 'Sequência comum'} ultima={etapa + 1 === trocas.length}
          aoAvancar={(nota) => {
            const todas = [...notas, nota];
            if (todas.length === trocas.length) guardar.mutate(notaDasTrocas(todas));
            setNotas(todas);
          }} />
      </>
    );
  }
  const nota = notaDasTrocas(notas);
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}`}>
        <Texto claro>{`Você achou a posição mais perto de primeira em ${notas.filter((n) => n === 100).length} de ${notas.length} trocas.`}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 70 ? 'Mão que anda pouco erra pouco. Agora faça igual na música inteira.' : 'Antes de trocar, procure a nota que os dois acordes têm em comum e segure.'}
      </TicoDiz>
      <DepoisDaPratica tipo="inversoes" guardar={guardar} />
      <Botao secundario titulo="Fazer de novo" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
