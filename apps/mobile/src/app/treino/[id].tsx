import { tr } from '@/lib/idioma';
import { compassoDaBatida, InstrumentoEnsino, NOTA_FIRME, NOTA_PARA_CONCLUIR, type RegistrarTreino } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { escreverPartes, partesDaMusica } from '@/lib/ensino/bateria-na-musica';
import { partesNoEndereco } from '@/lib/ensino/acordes-da-musica';
import { AcordesDaMusica } from '@/lib/ensino/cartao-acordes-da-musica';
import { escolherBatida, useBatidaDaMusica } from '@/lib/ensino/batida-da-musica';
import { batidasDaMusica, trocasDaBatida } from '@/lib/ensino/batidas';
import { avaliacoesParaEnviar, notaQueVale, type Avaliado } from '@/lib/ensino/confianca';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import { SeguirTreino } from '@/lib/ensino/treino-de-hoje';
import { evolucao } from '@/lib/ensino/evolucao';
import { Evolucao } from '@/lib/ensino/evolucao-tela';
import type { Passada } from '@/lib/ensino/exercicio-musica';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { BarraProgresso, CartaoExercicio, mediaDasNotas } from '@/lib/ensino/passo';
import { RepetirParte, tituloProxima, type Repeticao } from '@/lib/ensino/repetir-parte';
import { rapidoDoErro } from '@/lib/ensino/rapido-do-erro';
import { RapidosDaMusica } from '@/lib/ensino/rapidos-da-musica';
import { proximaVelocidade, trechoDaMusica } from '@/lib/ensino/trecho';
import { instrumentoDeclarado, instrumentoNaEscala } from '@/lib/ensino/treino';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { PreparoNoEnsaio } from '@/lib/prontidao';
import { useSessao } from '@/lib/sessao';
import { cores, fontes } from '@/lib/tema';
import { filaDeNotas } from '@/lib/ensino/fila-de-notas';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
import { treinoNoMeio, useParada } from '@/lib/ensino/guardar-parada';
import { nomeDoTreino, type Parada } from '@/lib/ensino/onde-parou';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Treino de uma música do culto: exercícios no tom, no BPM e no compasso dela, para o instrumento da pessoa. */
export default function TelaTreino() {
  const { id, igrejaId, cultoId, instrumento: pedido } = useLocalSearchParams<{ id: string; igrejaId: string; cultoId: string; instrumento?: string }>();
  const { token } = useSessao();
  const router = useRouter();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const escala = cultos.data?.itens.find((c) => c.id === cultoId)?.escala;
  const [escolhido, setEscolhido] = useState<InstrumentoEnsino | null>(() => InstrumentoEnsino.safeParse(pedido).data ?? null);
  // Já abre no instrumento da escala; sem escala, no que a pessoa disse tocar.
  const instrumento = escolhido ?? (eu.data && escala ? instrumentoNaEscala(escala, eu.data.usuario.id) ?? instrumentoDeclarado(eu.data.igrejas) : null);
  const batida = useBatidaDaMusica(id, instrumento);
  const treino = useQuery({
    queryKey: ['cultos', igrejaId, 'treino', cultoId, id, instrumento, batida],
    queryFn: () => api.treino(token!, igrejaId, cultoId, id, instrumento!, batida), enabled: !!token && !!instrumento,
  });
  const [etapa, setEtapa] = useState(-1); // -1 abertura; 0..n-1 exercício; n resultado
  const [inteira, setInteira] = useState(false); // a música toda, no lugar dos exercícios
  const [repeticao, setRepeticao] = useState<Repeticao | null>(null); // só uma parte, em outra velocidade
  const [rodada, setRodada] = useState(0);
  const [notas, setNotas] = useState<(Avaliado | null)[]>([]);
  const avaliou = useCallback((a: Avaliado) => {
    setNotas((v) => { const c = [...v]; c[etapa] = a; return c; });
  }, [etapa]);

  const passada = useRef<Passada | null>(null);
  const aoPassar = useCallback((p: Passada) => { passada.current = p; }, []);
  const cliente = useQueryClient();
  const chaveFeitos = ['treinos-feitos', igrejaId, id];
  const feitos = useQuery({ queryKey: chaveFeitos, queryFn: () => api.treinosFeitos(token!, igrejaId, id), enabled: !!token });
  const guardar = useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: (feito: RegistrarTreino) => filaDeNotas.enviarOuGuardar(token!, 'treino', [igrejaId, id], feito),
    onSuccess: (chegou) => chegou && Promise.all([chaveFeitos, ...CHAVES_DA_PRATICA].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });

  const t = treino.data;
  const musica = t?.musicaInteira?.tipo === 'musica' || t?.musicaInteira?.tipo === 'musica-canto' ? t.musicaInteira : null;
  const trecho = musica && repeticao ? trechoDaMusica(musica, repeticao.parte, repeticao.velocidade) : null;
  const lista = (repeticao ? trecho && [trecho] : inteira ? t?.musicaInteira && [t.musicaInteira] : t?.exercicios) || [];
  const total = lista.length;
  const media = mediaDasNotas(notas, total);
  const nome = t && nomeDoTreino(cultoId, id, t);
  const parada = useParada(treinoNoMeio, (etapa === -1 && nome) || null, t?.exercicios);
  const comecar = (aMusicaInteira: boolean) => { setInteira(aMusicaInteira); setRepeticao(null); setNotas([]); setEtapa(0); passada.current = null; guardar.reset(); };
  const repetir = (r: Repeticao) => { comecar(false); setRepeticao(r); setRodada((n) => n + 1); };
  const continuar = ({ etapa: onde, notas: feitas }: Parada) => { comecar(false); setNotas(feitas); setEtapa(onde); };
  // Quem parou no meio repete na mesma velocidade: meia volta não mostra se firmou.
  const proxima = repeticao && (passada.current?.completa === false ? repeticao.velocidade : proximaVelocidade(repeticao.velocidade, media));
  const parteFraca = (t && evolucao(feitos.data?.itens ?? [], t.instrumento, true)?.parteFraca) ?? null;
  const batidas = t && batidasDaMusica(t);
  const daBateria = musica && t?.instrumento === 'bateria' ? partesDaMusica(musica) : [];
  const passarInteira = t?.musicaInteira && <Botao secundario titulo={tr('Passar a música inteira')} onPress={() => comecar(true)} />;
  /** Só vai para o histórico o que foi até o fim: meia música não se compara com a música toda. */
  const parouNoMeio = inteira && passada.current?.completa === false;
  const avancar = () => {
    setEtapa(etapa + 1);
    // Só os exercícios: a música inteira e a parte repetida são de um fôlego só.
    if (!inteira && !repeticao) void (etapa + 1 < total ? treinoNoMeio.gravar({ de: nome!, etapa: etapa + 1, notas: notas.slice(0, etapa + 1) as Avaliado[] }) : treinoNoMeio.apagar());
    if (etapa + 1 < total || parouNoMeio || repeticao) return;
    guardar.mutate({ instrumento: t!.instrumento, inteira, nota: media, bpm: t!.bpm, partes: inteira ? passada.current?.partes : [], avaliacoes: avaliacoesParaEnviar(notas) });
  };
  const voltar = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/ensaio/[id]', params: { id: cultoId, igrejaId } }));

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: t?.titulo ?? tr('Treinar'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo={tr('Treinar')}><Texto>{tr('Entre com seu e-mail para treinar as músicas do culto.')}</Texto></Cartao>}
      {!!token && (treino.isLoading || cultos.isPending || eu.isPending) && <ActivityIndicator />}
      {treino.isError && <Aviso>{tr('Não consegui montar o treino. {0}', treino.error.message)}</Aviso>}
      {(cultos.isError || eu.isError) && <Aviso>{tr('Não consegui ver sua escala. Escolha o instrumento abaixo.')}</Aviso>}

      {!!token && etapa === -1 && (
        <Cartao titulo={tr('Seu instrumento')}>
          <Pilulas valor={instrumento} aoEscolher={setEscolhido}
            opcoes={InstrumentoEnsino.options.map((i) => ({ valor: i, rotulo: INSTRUMENTOS_ENSINO[i].rotulo }))} />
        </Cartao>
      )}

      {t && etapa === -1 && (
        <>
          <Cartao titulo={t.titulo}>
            <Texto forte>{[t.tom && tr('Tom {0}', t.tom), t.bpm && `${t.bpm} BPM`, t.compasso].filter(Boolean).join(' · ') || tr('Sem tom e sem BPM no cadastro.')}</Texto>
            {t.exercicios.map((e, i) => <Texto key={e.id}>{`${i + 1}. ${e.instrucao}`}</Texto>)}
            {t.avisos.map((a) => <Texto suave key={a}>{a}</Texto>)}
          </Cartao>
          {t.aulas.length > 0 && (
            <Cartao titulo={tr('Para estudar antes')}>
              {t.aulas.map((a) => (
                <Pressable key={a.aulaId} accessibilityRole="link" accessibilityLabel={tr('Aula {0}, {1} minutos. {2}', a.titulo, a.minutos, a.motivo)}
                  onPress={() => router.push({ pathname: '/aula/[id]', params: { id: a.aulaId } })} style={({ pressed }) => [estilos.aula, pressed && { opacity: 0.7 }]}>
                  <Texto suave>{a.motivo}</Texto>
                  <Text style={estilos.nomeAula}>{a.titulo}</Text>
                  <Texto suave>{tr('Aula de {0} min', a.minutos)}</Texto>
                </Pressable>
              ))}
            </Cartao>
          )}
          {parada && <Botao titulo={tr('Continuar do exercício {0}', parada.etapa + 1)} onPress={() => continuar(parada)} />}
          {t.exercicios.length > 0
            ? <Botao secundario={!!parada} titulo={parada ? tr('Começar do início') : tr('Começar o treino')} onPress={() => comecar(false)} />
            : <TicoDiz humor="desconfiado">{tr('Sem esses dados eu não consigo montar o treino. Enquanto isso, ensaie pelo link da versão.')}</TicoDiz>}
          {passarInteira}
          {t.bpm && <Botao secundario titulo={tr('Subir aos poucos até {0} BPM', t.bpm)} onPress={() => router.push({ pathname: '/ferramentas', params: { ate: t.bpm!, compasso: t.compasso ?? '4/4' } })} />}
          {trocasDaBatida(t, batida).map((x) => <Botao key={x.titulo} secundario titulo={x.titulo} onPress={() => escolherBatida(id, t.instrumento, x.id)} />)}
          {batidas && <Botao secundario titulo={t.instrumento === 'bateria' ? tr('Outras levadas para esta música') : tr('Outras batidas para esta música')} onPress={() => router.push({ pathname: '/batidas', params: { ...batidas, igrejaId, partes: musica && partesNoEndereco(musica) } })} />}
          {musica && <Botao secundario titulo={tr('Tocar com a banda de apoio')} onPress={() => router.push({ pathname: '/banda/[id]', params: { id, igrejaId, cultoId } })} />}
          {daBateria.length > 1 && <Botao secundario titulo={tr('Ver a bateria de cada parte')} onPress={() => router.push({ pathname: '/bateria-na-musica', params: { partes: escreverPartes(daBateria), bpm: String(musica!.bpm), compasso: compassoDaBatida(musica!.compasso)! } })} />}
          {musica && <AcordesDaMusica musica={musica} instrumento={t.instrumento} />}
          <RapidosDaMusica treino={t} musicaId={id} cultoId={cultoId} igrejaId={igrejaId} explica={tr('Um ou dois minutos cada, com o que ela pede.')} />
          {musica && <RepetirParte musica={musica} parteFraca={parteFraca} aoComecar={repetir} />}
          <Evolucao feitos={feitos.data?.itens} instrumento={t.instrumento} inteira={false} />
          <Evolucao feitos={feitos.data?.itens} instrumento={t.instrumento} inteira />
        </>
      )}

      {t && etapa >= 0 && <BarraProgresso etapa={etapa} total={total} />}
      {t && etapa >= 0 && etapa < total && (
        <CartaoExercicio comAjuda key={`${t.instrumento}-${inteira}-${rodada}-${etapa}`} ex={lista[etapa]!} etapa={etapa} total={total} avaliado={notas[etapa] ?? null}
          aoAvaliar={avaliou} aoPassar={aoPassar} aoAvancar={avancar} />
      )}

      {t && etapa >= 0 && etapa === total && repeticao && (
        <>
          <Cartao destaque titulo={tr('Resultado de {0}', repeticao.parte)}><Text style={estilos.nota}>{media}</Text></Cartao>
          <TicoDiz humor={proxima ? 'desconfiado' : 'animado'}>
            {!proxima ? tr('Firme na velocidade da música. Agora encaixe esta parte na música inteira.')
              : proxima > repeticao.velocidade ? tr('Firmou. Sobe um pouco e vê se continua assim.')
                : proxima < repeticao.velocidade ? tr('Correu demais. Mais devagar o dedo aprende o caminho.')
                  : tr('Está quase. Mais uma volta nesta velocidade.')}
          </TicoDiz>
          <Texto suave>{tr('Repetir uma parte é ensaio: não entra no histórico nem na meta do dia.')}</Texto>
          {proxima && <Botao titulo={tituloProxima(repeticao.velocidade, proxima)} onPress={() => repetir({ ...repeticao, velocidade: proxima })} />}
          {passarInteira}
          <Botao secundario titulo={tr('Escolher outro treino')} onPress={() => { setNotas([]); setRepeticao(null); setEtapa(-1); }} />
        </>
      )}
      {t && etapa >= 0 && etapa === total && !repeticao && (
        <>
          <Cartao destaque titulo={inteira ? tr('Resultado da música inteira') : tr('Resultado do treino')}><Text style={estilos.nota}>{media}</Text></Cartao>
          <TicoDiz humor={media >= NOTA_FIRME ? 'animado' : media >= NOTA_PARA_CONCLUIR ? 'sorrindo' : 'desconfiado'}>
            {media >= NOTA_FIRME ? tr('Tom e tempo na mão. Agora toque junto com a gravação.')
              : media >= NOTA_PARA_CONCLUIR ? tr('Está quase. Toque junto com a gravação e depois volte aqui.')
                : tr('Ainda não firmou. Repita o exercício devagar antes de ir para a gravação.')}
          </TicoDiz>
          {parouNoMeio && <Texto suave>{tr('Você parou no meio, então esta passada não entrou no seu histórico.')}</Texto>}
          {guardar.isError && <Aviso>{tr('Não consegui guardar este treino. {0}', guardar.error.message)}</Aviso>}
          {guardar.isError && <Botao secundario titulo={tr('Guardar de novo')} onPress={() => guardar.mutate(guardar.variables)} />}
          {guardar.isSuccess && <NotasEsperando><SeguirTreino depoisDe={id} /></NotasEsperando>}
          <Evolucao feitos={feitos.data?.itens} instrumento={t.instrumento} inteira={inteira} />
          {eu.data && escala?.some((e) => e.usuarioId === eu.data.usuario.id && e.confirmacao !== 'recusado') && (
            <Cartao titulo={tr('Como você está nesta música?')}>
              <PreparoNoEnsaio cultoId={cultoId} musicaId={id} igrejaId={igrejaId} token={token!} usuarioId={eu.data.usuario.id} />
            </Cartao>
          )}
          <Botao titulo={inteira ? tr('Passar de novo') : tr('Treinar de novo')} onPress={() => comecar(inteira)} />
          {!inteira && passarInteira}
          {media < NOTA_FIRME && <RapidosDaMusica treino={t} musicaId={id} cultoId={cultoId} igrejaId={igrejaId} explica={tr('Para firmar o que ainda escapa, sem sair desta música.')}
            primeiro={inteira ? null : rapidoDoErro(t, notas.map(notaQueVale))} />}
          {inteira && musica && <RepetirParte musica={musica} parteFraca={parteFraca} aoComecar={repetir} />}
          <Botao secundario titulo={tr('Escolher outro treino')} onPress={() => { setNotas([]); setInteira(false); setEtapa(-1); }} />
          <Botao secundario titulo={tr('Voltar para o ensaio')} onPress={voltar} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  nota: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.sobrePrimaria },
  aula: { minHeight: 44, borderLeftWidth: 4, borderLeftColor: cores.ambar, paddingLeft: 12, paddingVertical: 4 },
  nomeAula: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
});
