import type { RodadaLigar } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoLigacao } from '@/lib/ensino/cartao-ligacao';
import type { AoQuadro } from '@/lib/ensino/entrada-microfone';
import { TRECHO_DA_FRASE } from '@/lib/ensino/exercicio-frase';
import { notaDoRitmo as media } from '@/lib/ensino/ler-ritmo';
import { useEscuta } from '@/lib/ensino/microfone';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Notas de passagem no baixo: ir de um acorde ao outro andando, e não pulando. */
export default function TelaLigarAcordes() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const [vez, setVez] = useState(0);
  const rodada = useQuery({ queryKey: ['ligar-acordes', token, musicaId, cultoId], queryFn: () => api.rodadaLigar(token!, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Ligar os acordes', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Ligar os acordes">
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

function Rodada({ rodada: { afinacao, sequencias }, aoRepetir }: { rodada: RodadaLigar; aoRepetir: () => void }) {
  const [notas, setNotas] = useState<number[]>([]);
  const guardar = useGuardarPratica('ligar');
  const quadro = useRef<AoQuadro | null>(null);
  const escuta = useEscuta(TRECHO_DA_FRASE, (...q) => quadro.current?.(...q));
  const trocas = sequencias.flatMap(({ musica, tom, trocas: t }) => t.map((troca) => ({ troca, titulo: `${musica ?? 'Sequência comum'}, tom de ${tom}` })));
  const etapa = notas.length;
  const daVez = trocas[etapa];
  if (daVez) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={trocas.length} />
        {etapa === 0 && <TicoDiz humor="sorrindo">A nota do acorde cai no tempo 1. A de passagem vem logo antes e leva o ouvido até ela.</TicoDiz>}
        {!escuta.ligado && (
          <Cartao titulo="Vai tocar no baixo?">
            <Texto>O app ouve o seu instrumento aqui no aparelho. O som não é gravado nem enviado.</Texto>
            {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
            <Botao secundario titulo="Ligar o microfone" onPress={escuta.ligar} />
          </Cartao>
        )}
        <CartaoLigacao key={etapa} troca={daVez.troca} titulo={daVez.titulo} afinacao={afinacao} ouvindo={escuta.ligado} quadro={quadro} ultima={etapa + 1 === trocas.length}
          aoAvancar={(nota) => {
            const todas = [...notas, nota];
            if (todas.length === trocas.length) guardar.mutate(media(todas) ?? 0);
            setNotas(todas);
          }} />
      </>
    );
  }
  const nota = media(notas) ?? 0;
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}`}>
        <Texto claro>{`Você ligou ${notas.filter((n) => n === 100).length} de ${notas.length} trocas de primeira.`}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 70 ? 'Na música, escolha uma ou duas trocas para ligar. Todas de uma vez cansam o ouvido.' : 'Olhe para a nota de chegada, não para a de saída. A passagem mora do lado dela.'}
      </TicoDiz>
      <DepoisDaPratica tipo="ligar" guardar={guardar} />
      <Botao secundario titulo="Fazer de novo" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
