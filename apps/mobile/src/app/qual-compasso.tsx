import type { NivelOuvido, PerguntaCompasso, RodadaCompasso } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoPergunta } from '@/lib/ensino/cartao-pergunta';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { NIVEIS_COMPASSO, trechoEmSons } from '@/lib/ensino/qual-compasso';
import { audio, tocarNota, tocarPeca } from '@/lib/ensino/som';
import { notaDaRodada } from '@/lib/ensino/treino-ouvido';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Seis perguntas: o app toca quatro compassos e a pessoa diz qual é. */
export default function TelaQualCompasso() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['compasso', token, vez, nivel], queryFn: () => api.rodadaCompasso(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Dizer o compasso', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Dizer o compasso">
          <Texto>Entre com seu e-mail para o treino seguir o seu nível.</Texto>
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

/** Notas e bateria no mesmo relógio. Devolve como parar, ou nulo se o aparelho não tem som. */
function tocarTrecho(p: PerguntaCompasso, opcao: number): (() => void) | null {
  const ctx = audio();
  if (!ctx) return null;
  const inicio = ctx.currentTime + 0.05;
  const { notas, pecas } = trechoEmSons(p.opcoes[opcao]!, p.msPorPasso);
  const paradas = [
    ...notas.map((n) => tocarNota(n.nota, n.dura, inicio + n.em, n.volume)),
    ...pecas.map((x) => tocarPeca(x.peca, inicio + x.em, x.volume)),
  ];
  return () => paradas.forEach((parar) => parar());
}

function Rodada({ rodada: { nivel, perguntas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaCompasso; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [respostas, setRespostas] = useState<number[]>([]);
  const guardar = useGuardarPratica('compasso', nivel);
  const nota = notaDaRodada(perguntas, respostas);
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const p = perguntas[etapa];
  if (p) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={perguntas.length} />
        {etapa === 0 && respostas.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_COMPASSO[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{`${NIVEIS_COMPASSO[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
          </View>
        )}
        {etapa === 0 && (
          <TicoDiz humor="sorrindo">
            Ache a batida mais pesada, que é o 1. Depois conte quantas vêm até ela voltar. O acorde troca junto.
          </TicoDiz>
        )}
        <CartaoPergunta key={etapa} p={{ ...p, pergunta: 'Qual é o compasso?' }} tocarOpcao={(opcao) => tocarTrecho(p, opcao)}
          etapa={etapa} total={perguntas.length} resposta={respostas[etapa] ?? null} aoResponder={(r) => setRespostas([...respostas, r])} aoAvancar={avancar} />
      </>
    );
  }
  const certas = perguntas.filter((x, i) => respostas[i] === x.certa).length;
  // Só os compassos que escaparam, sem repetir.
  const escaparam = [...new Set(perguntas.flatMap((x, i) => (respostas[i] === x.certa ? [] : [x.opcoes[x.certa]!.rotulo])))];
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}, nível ${NIVEIS_COMPASSO[nivel].nome.toLowerCase()}`}>
        <Texto claro>{`Você acertou ${certas} de ${perguntas.length}.`}</Texto>
      </Cartao>
      {escaparam.length > 0 && <Cartao titulo="Para ouvir de novo"><Texto>{escaparam.join(' · ')}</Texto></Cartao>}
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota === 100 ? 'Nenhum escapou. Agora descubra o compasso das músicas do próximo culto só de ouvir.' : nota >= 70 ? 'Bom ouvido. Repita outro dia para firmar.' : 'Bata o pé só na batida mais pesada e conte as outras em voz alta. O número que se repete é a resposta.'}
      </TicoDiz>
      <DepoisDaPratica tipo="compasso" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
