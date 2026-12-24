import { tr } from '@/lib/idioma';
import { InstrumentoEnsino, type RegistrarTreino } from '@mgb/contratos';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { batidaGuardada } from '@/lib/ensino/batida-da-musica';
import { avaliacoesParaEnviar, notaQueVale, type Avaliado } from '@/lib/ensino/confianca';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import type { Passada } from '@/lib/ensino/exercicio-musica';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { emendasDoCulto } from '@/lib/ensino/passagem';
import { resumoDaPassada, type MusicaPassada } from '@/lib/ensino/passar-repertorio';
import { BarraProgresso, CartaoExercicio } from '@/lib/ensino/passo';
import { instrumentoDeclarado, instrumentoNaEscala } from '@/lib/ensino/treino';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { PreparoDaPassada } from '@/lib/prontidao';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { filaDeNotas } from '@/lib/ensino/fila-de-notas';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Passar o repertório do culto na ordem, uma música inteira depois da outra, como no dia. */
export default function TelaPassar() {
  const { id: cultoId, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token } = useSessao();
  const router = useRouter();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === cultoId);
  const [escolhido, setEscolhido] = useState<InstrumentoEnsino | null>(null);
  const naEscala = eu.data && culto ? instrumentoNaEscala(culto.escala, eu.data.usuario.id) : null;
  const instrumento = escolhido ?? naEscala ?? (eu.data && culto ? instrumentoDeclarado(eu.data.igrejas) : null);
  const repertorio = culto?.repertorio ?? [];
  const treinos = useQueries({
    queries: repertorio.map(({ musicaId }) => {
      const batida = instrumento && batidaGuardada(musicaId, instrumento);
      return {
        queryKey: ['cultos', igrejaId, 'treino', cultoId, musicaId, instrumento, batida],
        queryFn: () => api.treino(token!, igrejaId, cultoId, musicaId, instrumento!, batida), enabled: !!token && !!instrumento,
      };
    }),
  });
  const carregando = !!instrumento && treinos.some((t) => t.isPending);
  const erro = treinos.find((t) => t.error)?.error;
  const prontos = treinos.flatMap((t) => (t.data ? [t.data] : []));
  const fila = prontos.flatMap((t) => (t.musicaInteira ? [{ ...t, musicaInteira: t.musicaInteira }] : []));
  const deFora = prontos.filter((t) => !t.musicaInteira);

  const [etapa, setEtapa] = useState(-1); // -1 abertura; 0..n-1 música; n resultado
  const [rodada, setRodada] = useState(0);
  const [avaliado, setAvaliado] = useState<Avaliado | null>(null);
  const [feitas, setFeitas] = useState<MusicaPassada[]>([]);
  const [naoGuardadas, setNaoGuardadas] = useState<string[]>([]);
  const passada = useRef<Passada | null>(null);
  const aoPassar = useCallback((p: Passada) => { passada.current = p; }, []);
  const guardar = useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: ({ musicaId, feito }: { musicaId: string; titulo: string; feito: RegistrarTreino }) => filaDeNotas.enviarOuGuardar(token!, 'treino', [igrejaId, musicaId], feito),
    // Aqui, e não no mutate: a música seguinte pode terminar antes de esta resposta chegar.
    onError: (_, { titulo }) => setNaoGuardadas((v) => [...v, titulo]),
    onSuccess: (chegou, { musicaId }) => chegou && Promise.all([['treinos-feitos', igrejaId, musicaId], ...CHAVES_DA_PRATICA].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });

  const comecar = () => { setFeitas([]); setNaoGuardadas([]); setAvaliado(null); passada.current = null; setRodada((n) => n + 1); setEtapa(0); };
  const atual = fila[etapa];
  const seguir = () => {
    const nota = notaQueVale(avaliado);
    const parou = nota !== null && passada.current?.completa === false;
    setFeitas((v) => [...v, { musicaId: atual!.musicaId, titulo: atual!.titulo, nota, parou }]);
    // Só vai para o histórico o que foi até o fim, como no treino de uma música só.
    if (nota !== null && !parou) {
      const { musicaId, titulo, instrumento: qual, bpm } = atual!;
      guardar.mutate({ musicaId, titulo, feito: { instrumento: qual, inteira: true, nota, bpm, partes: passada.current?.partes ?? [], avaliacoes: avaliacoesParaEnviar([avaliado]) } });
    }
    passada.current = null;
    setAvaliado(null);
    setEtapa(etapa + 1);
  };
  const resumo = resumoDaPassada(feitas);
  const emendas = emendasDoCulto(repertorio);
  const treinar = (musicaId: string) => router.push({ pathname: '/treino/[id]', params: { id: musicaId, igrejaId, cultoId, ...(escolhido && { instrumento: escolhido }) } });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Passar o repertório'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo={tr('Passar o repertório')}><Texto>{tr('Entre com seu e-mail para passar as músicas do culto.')}</Texto></Cartao>}
      {!!token && (cultos.isPending || eu.isPending || carregando) && <ActivityIndicator />}
      {(cultos.isError || eu.isError) && <Aviso>{tr('Não consegui carregar o culto.')}</Aviso>}
      {cultos.data && !culto && <Cartao><Texto>{tr('Culto não encontrado.')}</Texto></Cartao>}
      {erro && <Aviso>{tr('Não consegui montar todas as músicas. {0}', erro.message)}</Aviso>}

      {culto && etapa === -1 && (
        <>
          <Cartao titulo={tr('Seu instrumento')}>
            <Pilulas valor={instrumento} aoEscolher={setEscolhido}
              opcoes={InstrumentoEnsino.options.map((i) => ({ valor: i, rotulo: INSTRUMENTOS_ENSINO[i].rotulo }))} />
          </Cartao>
          {repertorio.length === 0 && <Cartao><Texto>{tr('O repertório deste culto ainda não foi definido.')}</Texto></Cartao>}
          {!carregando && fila.length > 0 && (
            <Cartao titulo={fila.length === 1 ? tr('1 música') : tr('{0} músicas em sequência', fila.length)}>
              <Texto suave>{tr('Uma música inteira depois da outra, na ordem do culto. No fim você vê qual pede mais treino.')}</Texto>
              {fila.map((t, i) => <Texto key={i}>{`${i + 1}. ${t.titulo} · ${[t.tom, t.bpm && `${t.bpm} BPM`].filter(Boolean).join(' · ')}${t.batida ? ` · ${t.batida.nome}` : ''}`}</Texto>)}
            </Cartao>
          )}
          {!carregando && deFora.length > 0 && (
            <Cartao titulo={tr('Ficam de fora')}>
              {deFora.map((t, i) => <Texto key={i}>{t.titulo}</Texto>)}
              <Texto suave>{tr('Falta o BPM, o tom ou os compassos de cada parte no mapa. A liderança completa isso na página da música.')}</Texto>
            </Cartao>
          )}
          {!carregando && fila.length > 0 && <Botao titulo={tr('Começar pela primeira')} onPress={comecar} />}
        </>
      )}

      {etapa >= 0 && <BarraProgresso etapa={etapa} total={fila.length} />}
      {atual && (
        <>
          <CartaoExercicio key={`${rodada}-${etapa}`} ex={atual.musicaInteira} etapa={etapa} total={fila.length} avaliado={avaliado}
            titulo={tr('{0} de {1}: {2}', etapa + 1, fila.length, atual.titulo)} seguinte={etapa + 1 < fila.length ? tr('Próxima: {0}', fila[etapa + 1]!.titulo) : undefined}
            aoAvaliar={setAvaliado} aoPassar={aoPassar} aoAvancar={seguir} />
          {!avaliado && <Botao secundario titulo={tr('Pular esta música')} onPress={seguir} />}
        </>
      )}

      {etapa >= 0 && etapa === fila.length && (
        <>
          {resumo.media !== null && <Cartao destaque titulo={tr('Média das músicas inteiras')}><Text style={estilos.nota}>{resumo.media}</Text></Cartao>}
          <TicoDiz humor={resumo.treinar ? 'desconfiado' : 'animado'}>{resumo.frase}</TicoDiz>
          <Cartao titulo={tr('Música por música')}>
            {feitas.map((m, i) => (
              <View key={i} style={estilos.linha}>
                <View style={{ flex: 1 }}><Texto>{`${i + 1}. ${m.titulo}`}</Texto></View>
                <Texto forte>{m.nota === null ? tr('Pulou') : m.parou ? tr('Parou no meio') : String(m.nota)}</Texto>
              </View>
            ))}
          </Cartao>
          <NotasEsperando />
          {naoGuardadas.length > 0 && <Aviso>{tr('Não consegui guardar no histórico: {0}.', naoGuardadas.join(', '))}</Aviso>}
          {/* Passar noutro instrumento não diz como a pessoa está no que vai tocar. */}
          {eu.data && naEscala && naEscala === instrumento && (
            <PreparoDaPassada key={rodada} feitas={feitas} cultoId={cultoId} igrejaId={igrejaId} token={token!} usuarioId={eu.data.usuario.id} />
          )}
          {resumo.treinar && <Botao titulo={tr('Treinar {0}', resumo.treinar.titulo)} onPress={() => treinar(resumo.treinar!.musicaId)} />}
          {/* Aqui cada música começou do zero; no culto, estas não param. */}
          {emendas.length > 0 && (
            <Cartao titulo={emendas.length === 1 ? tr('Falta a emenda') : tr('Faltam as emendas')}>
              <Texto suave>{tr('No culto não há pausa entre estas músicas. Treine a virada de uma para a outra.')}</Texto>
              {emendas.map((e) => (
                <Acao key={e.ordem} titulo={`${e.de} → ${e.para}`} rotulo={tr('Treinar a passagem de {0} para {1}', e.de, e.para)}
                  aoTocar={() => router.push({ pathname: '/passagem/[id]', params: { id: cultoId, igrejaId, ordem: String(e.ordem) } })} />
              ))}
            </Cartao>
          )}
          <Botao secundario titulo={tr('Passar tudo de novo')} onPress={comecar} />
          <Botao secundario titulo={tr('Voltar para o ensaio')} onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/ensaio/[id]', params: { id: cultoId, igrejaId } }))} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  nota: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.sobrePrimaria },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 32 },
});
