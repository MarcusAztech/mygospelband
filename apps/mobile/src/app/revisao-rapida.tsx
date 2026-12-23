import type { RevisaoRapida } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { useRevisaoRapida } from '@/lib/ensino/cartao-revisao';
import { avaliacoesParaEnviar, notaQueVale, type Avaliado } from '@/lib/ensino/confianca';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import { filaDeNotas } from '@/lib/ensino/fila-de-notas';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
import { BarraProgresso, CartaoExercicio } from '@/lib/ensino/passo';
import { conviteDaRevisao, resultadoDaRevisao } from '@/lib/ensino/revisao-rapida';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

type Item = RevisaoRapida['itens'][number];
interface Feito { item: Item; avaliado: Avaliado; aparelho?: string }

/** Um exercício de cada aula vencida, em seguida. Cada nota vai na hora: parar no meio não perde o que foi feito. */
export default function TelaRevisaoRapida() {
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const revisao = useRevisaoRapida();
  // A lista muda no servidor a cada nota; a rodada em curso, não.
  const [rodada, setRodada] = useState<Item[] | null>(null);
  const [etapa, setEtapa] = useState(0);
  const [notas, setNotas] = useState<(Avaliado | null)[]>([]);
  const [falhas, setFalhas] = useState<Feito[]>([]);
  const aparelho = useRef<string | undefined>(undefined);

  const enviar = useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: ({ item, avaliado, aparelho: por }: Feito) => filaDeNotas.enviarOuGuardar(token!, 'aula', [item.aulaId],
      { nota: notaQueVale(avaliado) ?? 0, aparelho: por, avaliacoes: avaliacoesParaEnviar([avaliado]), refeitos: 1, soRevisao: true }),
    onSuccess: (chegou) => chegou && Promise.all([['progresso'], ...CHAVES_DA_PRATICA].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
    onError: (_, feito) => setFalhas((f) => [...f, feito]),
  });

  const avaliou = useCallback((a: Avaliado) => setNotas((v) => { const c = [...v]; c[etapa] = a; return c; }), [etapa]);
  const aoAparelho = useCallback((a: string) => { aparelho.current = a; }, []);
  const total = rodada?.length ?? 0;
  const item = rodada?.[etapa];
  const avancar = () => {
    const avaliado = notas[etapa];
    if (item && avaliado) enviar.mutate({ item, avaliado, aparelho: aparelho.current });
    setEtapa(etapa + 1);
  };
  const convite = revisao.data && conviteDaRevisao(revisao.data);
  const fim = rodada && etapa >= total ? resultadoDaRevisao(rodada, notas.map((n) => notaQueVale(n))) : null;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Revisão rápida', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && <Cartao titulo="Revisão rápida"><Texto>Entre na sua conta para eu saber o que você já estudou.</Texto><Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} /></Cartao>}
      {!rodada && token && revisao.isPending && <ActivityIndicator />}
      {!rodada && revisao.isError && <Cartao titulo="Revisão rápida"><Aviso>{`Não consegui carregar a revisão. ${revisao.error.message}`}</Aviso><Botao secundario titulo="Tentar de novo" onPress={() => revisao.refetch()} /></Cartao>}
      {!rodada && revisao.data && (convite ? (
        <Cartao titulo="Um exercício de cada">
          <Texto>{convite}</Texto>
          <Texto suave>Os assuntos vêm misturados, como no culto. A melhor nota de cada aula não muda.</Texto>
          <Botao titulo="Começar" onPress={() => setRodada(revisao.data.itens)} />
        </Cartao>
      ) : (
        <Cartao titulo="Revisão em dia">
          <Texto>Nada acumulado para rever agora. O treino de hoje avisa quando uma aula voltar.</Texto>
          <Botao secundario titulo="Voltar para a Escola" onPress={() => router.replace('/escola')} />
        </Cartao>
      ))}
      {rodada && <BarraProgresso etapa={etapa} total={total} />}
      {item && (
        <CartaoExercicio comAjuda key={item.aulaId} ex={item.exercicio} titulo={item.titulo} seguinte="Próxima aula" etapa={etapa} total={total} avaliado={notas[etapa] ?? null}
          nome={nomeNaAula} aoAvaliar={avaliou} aoAparelho={aoAparelho} aoAvancar={avancar} />
      )}
      {fim && rodada && (
        <>
          <Cartao destaque titulo="Resultado">
            {rodada.map((i, n) => <Texto claro key={i.aulaId}>{`${i.titulo}: ${notaQueVale(notas[n] ?? null) ?? 0}`}</Texto>)}
          </Cartao>
          <TicoDiz humor={fim.voltam.length === total ? 'desconfiado' : 'animado'}>{fim.frase}</TicoDiz>
          <NotasEsperando />
          {falhas.length > 0 && (
            <>
              <Aviso>{`Não consegui guardar ${falhas.length === 1 ? 'uma nota' : `${falhas.length} notas`}.`}</Aviso>
              <Botao secundario titulo="Guardar de novo" onPress={() => { const de = falhas; setFalhas([]); de.forEach((f) => enviar.mutate(f)); }} />
            </>
          )}
          {fim.voltam.map((i) => <Botao secundario key={i.aulaId} titulo={`Abrir a aula ${i.titulo}`} onPress={() => router.push(`/aula/${i.aulaId}`)} />)}
          <Botao titulo="Voltar para a Escola" onPress={() => router.replace('/escola')} />
        </>
      )}
    </Tela>
  );
}
