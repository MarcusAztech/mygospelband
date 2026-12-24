import { tr } from '@/lib/idioma';
import type { RevisaoRapida } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { useSessao } from '../sessao';
import { TicoDiz } from '../tico';
import { nomeNaAula } from './avaliacao';
import { avaliacoesParaEnviar, notaQueVale, type Avaliado } from './confianca';
import { CHAVES_DA_PRATICA } from './dia';
import { filaDeNotas } from './fila-de-notas';
import { NotasEsperando } from './guardar-nota';
import { BarraProgresso, CartaoExercicio } from './passo';

export type ItemDaRodada = RevisaoRapida['itens'][number];
interface Feito { item: ItemDaRodada; avaliado: Avaliado; aparelho?: string }

/**
 * Um exercício de cada aula já concluída, em seguida, e o resultado. Cada nota vai na hora: parar no meio não perde o que foi feito.
 * `itens` não pode mudar no meio da rodada.
 */
export function RodadaDeAulas({ itens, resultado }: {
  itens: ItemDaRodada[]; resultado: (itens: ItemDaRodada[], notas: (number | null)[]) => { frase: string; voltam: ItemDaRodada[] };
}) {
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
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
  const total = itens.length;
  const item = itens[etapa];
  const avancar = () => {
    const avaliado = notas[etapa];
    if (item && avaliado) enviar.mutate({ item, avaliado, aparelho: aparelho.current });
    setEtapa(etapa + 1);
  };
  const fim = etapa >= total ? resultado(itens, notas.map((n) => notaQueVale(n))) : null;

  return (
    <>
      <BarraProgresso etapa={etapa} total={total} />
      {item && (
        <CartaoExercicio comAjuda key={item.aulaId} ex={item.exercicio} titulo={item.titulo} seguinte={tr('Próxima aula')} etapa={etapa} total={total} avaliado={notas[etapa] ?? null}
          nome={nomeNaAula} aoAvaliar={avaliou} aoAparelho={aoAparelho} aoAvancar={avancar} />
      )}
      {fim && (
        <>
          <Cartao destaque titulo={tr('Resultado')}>
            {itens.map((i, n) => <Texto claro key={i.aulaId}>{`${i.titulo}: ${notaQueVale(notas[n] ?? null) ?? 0}`}</Texto>)}
          </Cartao>
          <TicoDiz humor={fim.voltam.length === total ? 'desconfiado' : 'animado'}>{fim.frase}</TicoDiz>
          <NotasEsperando />
          {falhas.length > 0 && (
            <>
              <Aviso>{tr('Não consegui guardar {0}.', falhas.length === 1 ? tr('uma nota') : tr('{0} notas', falhas.length))}</Aviso>
              <Botao secundario titulo={tr('Guardar de novo')} onPress={() => { const de = falhas; setFalhas([]); de.forEach((f) => enviar.mutate(f)); }} />
            </>
          )}
          {fim.voltam.map((i) => <Botao secundario key={i.aulaId} titulo={tr('Abrir a aula {0}', i.titulo)} onPress={() => router.push(`/aula/${i.aulaId}`)} />)}
          <Botao titulo={tr('Voltar para a Escola')} onPress={() => router.replace('/escola')} />
        </>
      )}
    </>
  );
}
