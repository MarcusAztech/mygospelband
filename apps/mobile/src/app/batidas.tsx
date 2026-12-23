import { BATIDA_COMUM, type Batida, type CombinarBatida, CompassoBatida, InstrumentoBatida } from '@mgb/contratos';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { lerPartes, type ParteEscrita } from '@/lib/ensino/acordes-da-musica';
import { batidaNosAcordes } from '@/lib/ensino/batida-nos-acordes';
import { lerCompassos } from '@/lib/ensino/compassos-escritos';
import { escolherBatida, useBatidaDaMusica } from '@/lib/ensino/batida-da-musica';
import { andamentoDaBatida, exercicioDaBatida, partesDaBatida, porAndamento, serveNaMusica, sonsDaBatida, ultimoCompasso } from '@/lib/ensino/batidas';
import { chaveDoCombinado } from '@/lib/ensino/combinado';
import { BaterAndamento, ControleBpm } from '@/lib/ensino/controle-bpm';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { Grade } from '@/lib/ensino/exercicios-golpes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { NotaDaParte } from '@/lib/ensino/por-partes';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarBatida } from '@/lib/ensino/tocar-batida';
import { TocarJunto } from '@/lib/ensino/tocar-junto';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const INSTRUMENTOS: { valor: InstrumentoBatida; rotulo: string }[] = [
  { valor: 'bateria', rotulo: 'Bateria' }, { valor: 'violao', rotulo: 'Violão' }, { valor: 'guitarra', rotulo: 'Guitarra' }, { valor: 'baixo', rotulo: 'Baixo' },
];
const nada = () => undefined;

/** Batidas e levadas: achar a que combina com o compasso e o andamento da música, ouvir e treinar. */
export default function TelaBatidas() {
  const router = useRouter();
  const { token } = useSessao();
  // Quem vem do treino de uma música traz o instrumento, o compasso e o andamento dela.
  const vindo = useLocalSearchParams<{ instrumento?: string; compasso?: string; bpm?: string; musica?: string; musicaId?: string; igrejaId?: string; partes?: string }>();
  const daMusica = useMemo(() => lerPartes(vindo.partes), [vindo.partes]);
  const [instrumento, setInstrumento] = useState(InstrumentoBatida.safeParse(vindo.instrumento).data);
  const [compasso, setCompasso] = useState(CompassoBatida.safeParse(vindo.compasso).data);
  // Sem escolha, vale o andamento que o servidor sugere para o compasso.
  const [escolhido, setEscolhido] = useState(Number(vindo.bpm) > 0 ? limitarBpm(Number(vindo.bpm)) : undefined);
  const [treinando, setTreinando] = useState<string | null>(null);
  const [junto, setJunto] = useState<string | null>(null);
  const [maisAberto, setMaisAberto] = useState(false);
  const { tocando, semSom, ouvir, calar } = useOuvir();
  const batidas = useQuery({
    queryKey: ['batidas', token, instrumento, compasso], queryFn: () => api.batidas(token!, { instrumento, compasso }), enabled: !!token, placeholderData: keepPreviousData, staleTime: Infinity,
  });
  const b = batidas.data;
  const minha = useBatidaDaMusica(vindo.musicaId, b?.instrumento);
  const { combinada, combinar, lider } = useCombinada(vindo.igrejaId, vindo.musicaId, b?.instrumento);
  const emUso = minha ?? combinada;
  const usar = (id: string) => {
    calar();
    // A combinada vale sem escolha minha; deixar de usar a combinada é escolher a comum.
    const larga = emUso === id;
    escolherBatida(vindo.musicaId!, b!.instrumento, larga ? (combinada === id ? BATIDA_COMUM : null) : combinada === id ? null : id);
    if (!larga && router.canGoBack()) router.back();
  };
  const bpm = escolhido ?? b?.bpm ?? 72;
  const mudarBpm = (n: number) => { calar(); setEscolhido(n); };
  const { servem, outras } = porAndamento(b?.itens ?? [], bpm);
  const treino = b?.itens.find((x) => x.id === treinando);
  const comigo = b?.itens.find((x) => x.id === junto);
  const cartao = (x: Batida) => (
    <Cartao key={x.id} titulo={x.nome}>
      <Texto>{x.quando}</Texto>
      {ultimoCompasso(x) > 0 && <Texto suave>{`Compasso ${ultimoCompasso(x) + 1} de ${ultimoCompasso(x) + 1}:`}</Texto>}
      <Grade ex={exercicioDaBatida(x, bpm)} compasso={ultimoCompasso(x)} passo={null} />
      <Texto suave>{`Funciona de ${x.bpmDe} a ${x.bpmAte} BPM.`}</Texto>
      <Fila>
        <Acao titulo={tocando === x.id ? 'Parar' : 'Ouvir'} rotulo={`${tocando === x.id ? 'Parar' : 'Ouvir'}: ${x.nome}`}
          aoTocar={() => (tocando === x.id ? calar() : ouvir(x, b!.instrumento, andamentoDaBatida(x, bpm)))} />
        <Acao titulo={`Treinar em ${andamentoDaBatida(x, bpm)} BPM`} rotulo={`Treinar em ${andamentoDaBatida(x, bpm)} BPM: ${x.nome}`} aoTocar={() => { calar(); setTreinando(x.id); }} />
        <Acao titulo="Tocar junto" rotulo={`Tocar junto: ${x.nome}`} aoTocar={() => { calar(); setJunto(x.id); }} />
      </Fila>
      {vindo.musicaId && emUso === x.id && <Texto forte>{`Em uso em ${vindo.musica}.`}</Texto>}
      {combinada === x.id && <Texto suave>Combinada com a banda.</Texto>}
      {vindo.musicaId && ([emUso, combinada].includes(x.id) || serveNaMusica(x, vindo)) && (
        <Fila>
          <Acao titulo={emUso === x.id ? 'Deixar de usar' : 'Usar nesta música'} rotulo={`${emUso === x.id ? 'Deixar de usar' : 'Usar nesta música'}: ${x.nome}`}
            aoTocar={() => usar(x.id)} />
          {lider && <Acao titulo={combinada === x.id ? 'Desfazer o combinado' : 'Combinar com a banda'} rotulo={`${combinada === x.id ? 'Desfazer o combinado' : 'Combinar com a banda'}: ${x.nome}`}
            aoTocar={() => { if (!combinar.isPending) combinar.mutate({ instrumento: b!.instrumento, batidaId: combinada === x.id ? null : x.id }); }} />}
        </Fila>
      )}
    </Cartao>
  );

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Batidas e levadas', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Batidas e levadas">
          <Texto>Entre com seu e-mail para achar a batida das músicas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && batidas.isPending && <ActivityIndicator />}
      {batidas.isError && (
        <>
          <Aviso>{`Não consegui carregar as batidas. ${batidas.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => batidas.refetch()} />
        </>
      )}
      {b && treino && <Treinar key={treino.id} batida={treino} instrumento={b.instrumento} daMusica={b.compasso === vindo.compasso ? daMusica : []} bpm={andamentoDaBatida(treino, bpm)} aoVoltar={() => setTreinando(null)} />}
      {b && comigo && <TocarJunto key={comigo.id} batida={comigo} instrumento={b.instrumento} daMusica={b.compasso === vindo.compasso ? daMusica : undefined} bpm={andamentoDaBatida(comigo, bpm)} aoVoltar={() => setJunto(null)} />}
      {b && !treino && !comigo && (
        <>
          <TicoDiz humor="sorrindo">Uma música aceita mais de uma batida. Escolha pelo compasso, pelo andamento e pelo que o resto da banda está fazendo.</TicoDiz>
          <Cartao titulo={vindo.musica ? `Para ${vindo.musica}` : 'Qual música?'}>
            {!vindo.musica && b.musicas.length > 0 && (
              <>
                <Texto suave>Dos cultos da sua igreja:</Texto>
                <Pilulas valor={null} aoEscolher={(i) => { const m = b.musicas[Number(i)]!; setCompasso(m.compasso); mudarBpm(limitarBpm(m.bpm)); }}
                  opcoes={b.musicas.map((m, i) => ({ valor: String(i), rotulo: `${m.titulo} · ${m.compasso} · ${m.bpm}` }))} />
              </>
            )}
            <Pilulas opcoes={INSTRUMENTOS} valor={b.instrumento} aoEscolher={(i) => { calar(); setInstrumento(i); }} />
            <Pilulas opcoes={CompassoBatida.options.map((c) => ({ valor: c, rotulo: c }))} valor={b.compasso} aoEscolher={(c) => { calar(); setEscolhido(undefined); setCompasso(c); }} />
            <ControleBpm bpm={bpm} aoMudar={mudarBpm} />
            {b.compasso === '6/8' && <Texto suave>No 6/8, conte dois pulsos por compasso: no 1 e no 4.</Texto>}
            <BaterAndamento aoMudar={mudarBpm} />
          </Cartao>
          {b.instrumento === 'bateria' && <Botao secundario titulo="Exercícios de mão" onPress={() => { calar(); router.push('/maos'); }} />}
          {lider && <Texto suave>“Combinar com a banda” vale no treino e na banda de apoio de todos da igreja, e avisa no celular quem vai tocar a música nas próximas duas semanas. “Usar nesta música” vale só para você.</Texto>}
          {combinar.isError && <Aviso>{`Não consegui salvar o combinado. ${combinar.error.message}`}</Aviso>}
          {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
          {servem.length === 0 && <Texto>{`Nenhuma batida daqui funciona bem em ${bpm} BPM. Veja as de outro andamento.`}</Texto>}
          {servem.map(cartao)}
          {outras.length > 0 && !maisAberto && <Botao secundario titulo={`Ver mais ${outras.length} para outro andamento`} onPress={() => setMaisAberto(true)} />}
          {maisAberto && outras.length > 0 && <Texto forte>Para outro andamento</Texto>}
          {maisAberto && outras.map(cartao)}
        </>
      )}
    </Tela>
  );
}

/** A batida que a liderança combinou para a música neste instrumento, e como mudar. */
function useCombinada(igrejaId: string | undefined, musicaId: string | undefined, instrumento: InstrumentoBatida | undefined) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const chave = chaveDoCombinado(igrejaId, musicaId);
  const daMusica = !!token && !!igrejaId && !!musicaId;
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: daMusica });
  const lista = useQuery({ queryKey: chave, queryFn: () => api.batidasCombinadas(token!, igrejaId!, musicaId!), enabled: daMusica });
  const papel = eu.data?.igrejas.find((i) => i.id === igrejaId)?.papel;
  const combinar = useMutation({
    mutationFn: (corpo: CombinarBatida) => api.combinarBatida(token!, igrejaId!, musicaId!, corpo),
    onSuccess: (nova, { instrumento: qual }) => {
      // Quem combina passa a treinar com o combinado.
      escolherBatida(musicaId!, qual, null);
      cliente.setQueryData(chave, nova);
      return cliente.invalidateQueries({ queryKey: ['cultos', igrejaId, 'treino'] });
    },
  });
  const combinada = lista.data?.itens.find((i) => i.instrumento === instrumento)?.batida.id ?? null;
  return { combinada, combinar, lider: daMusica && lista.isSuccess && (papel === 'lider' || papel === 'admin') };
}

/** Toca uma batida por vez e sabe qual está soando. */
function useOuvir() {
  const [tocando, setTocando] = useState<string | null>(null);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  const calar = useCallback(() => { parar.current?.(); parar.current = null; setTocando(null); }, []);
  useEffect(() => () => parar.current?.(), []);
  const ouvir = (b: Batida, instrumento: InstrumentoBatida, bpm: number) => {
    calar();
    parar.current = tocarBatida(sonsDaBatida(b, instrumento, bpm), calar);
    setSemSom(!parar.current);
    if (parar.current) setTocando(b.id);
  };
  return { tocando, semSom, ouvir, calar };
}

const SO_O_RITMO = 'ritmo';

function Treinar({ batida, instrumento, daMusica, bpm, aoVoltar }: { batida: Batida; instrumento: InstrumentoBatida; daMusica: ParteEscrita[]; bpm: number; aoVoltar: () => void }) {
  const partes = useMemo(() => partesDaBatida(batida), [batida]);
  const [parte, setParte] = useState(Math.max(0, partes.length - 1));
  const [notaDaParte, setNotaDaParte] = useState<number | null>(null);
  const inteira = parte >= partes.length - 1;
  const [trecho, setTrecho] = useState(daMusica[0]?.nome ?? SO_O_RITMO);
  const ex = useMemo(() => {
    const escrita = partes[parte]?.batida ?? batida;
    const acordes = daMusica.find((p) => p.nome === trecho)?.acordes;
    return exercicioDaBatida((acordes && instrumento !== 'bateria' && batidaNosAcordes(escrita, lerCompassos(acordes).compassos, instrumento).batida) || escrita, bpm);
  }, [partes, parte, batida, bpm, daMusica, trecho, instrumento]);
  const guardar = useGuardarPratica('batidas');
  const { mutate, reset } = guardar;
  // Só a levada inteira vira nota guardada: a de uma parte faria a evolução parecer melhor do que é.
  const terminar = useCallback((nota: number) => (inteira ? mutate(nota) : setNotaDaParte(nota)), [mutate, inteira]);
  const irPara = (n: number) => { setNotaDaParte(null); reset(); setParte(n); };
  const nota = guardar.isIdle ? undefined : guardar.variables;
  return (
    <Cartao titulo={batida.nome}>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.rotulo }))} valor={String(parte)} aoEscolher={(i) => irPara(Number(i))} />}
      {instrumento !== 'bateria' && daMusica.length > 0 && (
        <Pilulas valor={trecho} aoEscolher={(t) => { reset(); setTrecho(t); }} opcoes={[...daMusica.map((p) => ({ valor: p.nome, rotulo: p.nome })), { valor: SO_O_RITMO, rotulo: 'Só o ritmo' }]} />
      )}
      <Texto>{ex.instrucao}</Texto>
      {'acordes' in ex && <Texto suave>A nota é do ritmo. O app não confere o acorde, e pode errar o compasso em que ele troca.</Texto>}
      <ExercicioNaTela key={`${parte} ${trecho}`} ex={ex} aoTerminar={terminar} aoAparelho={nada} />
      {notaDaParte !== null && !inteira && (
        <NotaDaParte nota={notaDaParte} seguinte={partes[parte + 1]!.rotulo} aoSeguir={() => irPara(parte + 1)} aviso="A nota guardada é a da levada inteira." />
      )}
      {nota !== undefined && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{`Nota ${nota}. ${nota >= 90 ? 'Agora toque com a gravação da música.' : nota >= 70 ? 'Bom caminho. Repita até sair sem olhar a grade.' : partes.length > 1 ? 'Monte por partes e depois junte tudo.' : 'Baixe o andamento, acerte e depois suba.'}`}</Texto>
          {nota < 70 && partes.length > 1 && <Botao titulo="Treinar por partes" onPress={() => irPara(0)} />}
          <DepoisDaPratica tipo="batidas" guardar={guardar} />
        </View>
      )}
      <Botao secundario titulo="Escolher outra batida" onPress={aoVoltar} />
    </Cartao>
  );
}
