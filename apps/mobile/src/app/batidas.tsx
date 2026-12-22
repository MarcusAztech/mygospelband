import { type Batida, CompassoBatida, InstrumentoBatida } from '@mgb/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { escolherBatida, useBatidaDaMusica } from '@/lib/ensino/batida-da-musica';
import { andamentoDaBatida, exercicioDaBatida, porAndamento, serveNaMusica, sonsDaBatida, ultimoCompasso } from '@/lib/ensino/batidas';
import { BaterAndamento, ControleBpm } from '@/lib/ensino/controle-bpm';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { Grade } from '@/lib/ensino/exercicios-golpes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { audio, tocarNota, tocarPeca } from '@/lib/ensino/som';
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
  const vindo = useLocalSearchParams<{ instrumento?: string; compasso?: string; bpm?: string; musica?: string; musicaId?: string }>();
  const [instrumento, setInstrumento] = useState(InstrumentoBatida.safeParse(vindo.instrumento).data);
  const [compasso, setCompasso] = useState(CompassoBatida.safeParse(vindo.compasso).data);
  // Sem escolha, vale o andamento que o servidor sugere para o compasso.
  const [escolhido, setEscolhido] = useState(Number(vindo.bpm) > 0 ? limitarBpm(Number(vindo.bpm)) : undefined);
  const [treinando, setTreinando] = useState<string | null>(null);
  const [maisAberto, setMaisAberto] = useState(false);
  const { tocando, semSom, ouvir, calar } = useOuvir();
  const batidas = useQuery({
    queryKey: ['batidas', token, instrumento, compasso], queryFn: () => api.batidas(token!, { instrumento, compasso }), enabled: !!token, placeholderData: keepPreviousData, staleTime: Infinity,
  });
  const b = batidas.data;
  const emUso = useBatidaDaMusica(vindo.musicaId, b?.instrumento);
  const usar = (id: string | null) => {
    calar();
    escolherBatida(vindo.musicaId!, b!.instrumento, id);
    if (id && router.canGoBack()) router.back();
  };
  const bpm = escolhido ?? b?.bpm ?? 72;
  const mudarBpm = (n: number) => { calar(); setEscolhido(n); };
  const { servem, outras } = porAndamento(b?.itens ?? [], bpm);
  const treino = b?.itens.find((x) => x.id === treinando);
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
      </Fila>
      {vindo.musicaId && emUso === x.id && <Texto forte>{`Em uso em ${vindo.musica}.`}</Texto>}
      {vindo.musicaId && (emUso === x.id || serveNaMusica(x, vindo)) && (
        <Fila>
          <Acao titulo={emUso === x.id ? 'Deixar de usar' : 'Usar nesta música'} rotulo={`${emUso === x.id ? 'Deixar de usar' : 'Usar nesta música'}: ${x.nome}`}
            aoTocar={() => usar(emUso === x.id ? null : x.id)} />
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
      {b && treino && <Treinar key={treino.id} batida={treino} bpm={andamentoDaBatida(treino, bpm)} aoVoltar={() => setTreinando(null)} />}
      {b && !treino && (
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

/** Toca uma batida por vez e sabe qual está soando. */
function useOuvir() {
  const [tocando, setTocando] = useState<string | null>(null);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  const calar = useCallback(() => { parar.current?.(); parar.current = null; setTocando(null); }, []);
  useEffect(() => () => parar.current?.(), []);
  const ouvir = (b: Batida, instrumento: InstrumentoBatida, bpm: number) => {
    calar();
    const ctx = audio();
    setSemSom(!ctx);
    if (!ctx) return;
    const inicio = ctx.currentTime + 0.1;
    const sons = sonsDaBatida(b, instrumento, bpm);
    const paradas = sons.map((s) => ('peca' in s ? tocarPeca(s.peca, inicio + s.em, s.volume) : tocarNota(s.nota, s.dura, inicio + s.em, s.volume)));
    const fim = setTimeout(calar, (Math.max(...sons.map((s) => s.em)) + 1) * 1000);
    parar.current = () => { clearTimeout(fim); paradas.forEach((p) => p()); };
    setTocando(b.id);
  };
  return { tocando, semSom, ouvir, calar };
}

function Treinar({ batida, bpm, aoVoltar }: { batida: Batida; bpm: number; aoVoltar: () => void }) {
  const ex = useMemo(() => exercicioDaBatida(batida, bpm), [batida, bpm]);
  const guardar = useGuardarPratica('batidas');
  const { mutate } = guardar;
  const terminar = useCallback((nota: number) => mutate(nota), [mutate]);
  return (
    <Cartao titulo={batida.nome}>
      <Texto>{ex.instrucao}</Texto>
      <ExercicioNaTela ex={ex} aoTerminar={terminar} aoAparelho={nada} />
      {guardar.variables !== undefined && !guardar.isIdle && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{`Nota ${guardar.variables}. ${guardar.variables >= 90 ? 'Agora toque com a gravação da música.' : guardar.variables >= 70 ? 'Bom caminho. Repita até sair sem olhar a grade.' : 'Baixe o andamento, acerte e depois suba.'}`}</Texto>
          <DepoisDaPratica tipo="batidas" guardar={guardar} />
        </View>
      )}
      <Botao secundario titulo="Escolher outra batida" onPress={aoVoltar} />
    </Cartao>
  );
}
