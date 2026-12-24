import { tr } from '@/lib/idioma';
import type { AndamentoDoPulso, NivelOuvido, TreinoDePulso } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AvisoDoAtraso } from '@/lib/ensino/ajuste-do-som';
import { atrasoDoSom } from '@/lib/ensino/atraso-do-som';
import { avaliarPulso, comoVoltou, NIVEIS_PULSO, pulsosDoTreino, type ResultadoDoPulso } from '@/lib/ensino/pulso';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { audio, tocarSons } from '@/lib/ensino/som';
import { ToquesNoTempo } from '@/lib/ensino/toques-no-tempo';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
const NOTA_FORTE = 96, NOTA_FRACA = 89;
const nomeDoAndamento = (a: AndamentoDoPulso) => `${a.titulo ? `${a.titulo}, ` : ''}${a.bpm} BPM${a.compasso === '4/4' ? '' : ` ${tr('em {0}', a.compasso)}`}`;

/** Segurar o tempo: o clique toca, some e volta, e a pessoa não para de bater. */
export default function TelaPulso() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const treino = useQuery({ queryKey: ['pulso', token, nivel, musicaId, cultoId], queryFn: () => api.pulso(token!, nivel, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity, gcTime: 0 });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Segurar o tempo'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Segurar o tempo')}>
          <Texto>{tr('Entre com seu e-mail para guardar as notas e subir de nível.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && treino.isPending && <ActivityIndicator />}
      {treino.isError && (
        <>
          <Aviso>{tr('Não consegui montar o treino. {0}', treino.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => treino.refetch()} />
        </>
      )}
      {treino.data && <Treino key={treino.data.nivel} treino={treino.data} aoEscolherNivel={setNivel} />}
    </Tela>
  );
}

type Fase = 'parado' | 'contando' | 'tocando';

function Treino({ treino: { nivel, vezes, andamentos }, aoEscolherNivel }: { treino: TreinoDePulso; aoEscolherNivel: (n: NivelOuvido) => void }) {
  const [qual, setQual] = useState(0);
  const [fase, setFase] = useState<Fase>('parado');
  /** O número a contar; nulo enquanto o clique some, para a tela também não marcar o tempo. */
  const [numero, setNumero] = useState<number | null>(1);
  const [feito, setFeito] = useState<ResultadoDoPulso | null>(null);
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const calar = useRef<(() => void) | null>(null);
  const guardar = useGuardarPratica('pulso', nivel);
  const andamento = andamentos[qual]!;
  const parado = fase === 'parado';

  const limpar = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; calar.current?.(); calar.current = null; }, []);
  useEffect(() => limpar, [limpar]);
  const bater = useCallback(() => { toques.current.push(performance.now()); }, []);
  useEffect(() => {
    if (parado || typeof window === 'undefined' || !window.addEventListener) return;
    const aoApertar = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) bater();
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [parado, bater]);

  const comecar = () => {
    limpar();
    if (!audio()) return setSemSom(true);
    const intervalo = 60_000 / andamento.bpm;
    const pulsos = pulsosDoTreino(andamento, vezes);
    // Um compasso só ouvindo; dois quando ele tem só duas batidas.
    const contagem = andamento.pulsos === 2 ? 4 : andamento.pulsos;
    const antes = 600;
    // Quando a pessoa ouve, e não quando o app manda tocar.
    const ouvido = antes + atrasoDoSom();
    const todos = [...Array.from({ length: contagem }, (_, i) => ({ forte: i % andamento.pulsos === 0, vez: null })), ...pulsos];
    const inicio = performance.now() + ouvido + contagem * intervalo;
    calar.current = tocarSons(todos.flatMap((p, i) => (p.vez === null
      ? [{ nota: p.forte ? NOTA_FORTE : NOTA_FRACA, em: (antes + i * intervalo) / 1000, dura: 0.12, volume: 0.3 }] : [])));
    todos.forEach((p, i) => {
      timers.current.push(setTimeout(() => {
        setNumero(p.vez === null ? (i % andamento.pulsos) + 1 : null);
        if (i === contagem) setFase('tocando');
      }, ouvido + i * intervalo));
    });
    toques.current = [];
    guardar.reset();
    setFeito(null);
    setNumero(1);
    setFase('contando');
    timers.current.push(setTimeout(() => {
      limpar();
      const r = avaliarPulso(andamento, pulsos, inicio, toques.current);
      setFeito(r);
      setFase('parado');
      // Quem não bateu nada não treinou.
      if (toques.current.length) guardar.mutate(r.nota);
    }, ouvido + todos.length * intervalo));
  };

  if (!parado) {
    const texto = fase === 'contando' ? tr('Prepare, só ouvindo') : numero === null ? tr('Sem clique: continue batendo') : tr('Bata junto com o clique');
    return (
      <Cartao titulo={nomeDoAndamento(andamento)}>
        <View role="button" aria-label={tr('Bater')} style={[estilos.pele, numero === null && estilos.silencio, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); bater(); }}>
          <Text style={estilos.numero}>{numero ?? '🤫'}</Text>
          <Text style={estilos.dica} accessibilityLiveRegion="polite">{texto}</Text>
        </View>
        <Texto suave>{tr('Toque aqui ou na barra de espaço, uma vez por tempo.')}</Texto>
        <Botao secundario titulo={tr('Parar')} onPress={() => { limpar(); setFase('parado'); }} />
      </Cartao>
    );
  }
  return (
    <>
      {feito && (
        <>
          <Cartao destaque titulo={tr('Nota {0}', feito.nota)}>
            {feito.bpmSemClique !== null && <Texto claro>{tr('O clique estava em {0} BPM. Sem ele, você foi a {1}.', andamento.bpm, feito.bpmSemClique)}</Texto>}
            <Texto claro>{tr('A sua última batida, cada vez que o clique sumiu:')}</Texto>
            {feito.voltas.map((v, i) => <Texto claro key={i}>{tr('{0}ª vez: {1}', i + 1, comoVoltou(v))}</Texto>)}
          </Cartao>
          <TicoDiz humor={feito.nota >= 70 ? 'animado' : 'desconfiado'}>{feito.retorno}</TicoDiz>
          <ToquesNoTempo toques={feito.toques} />
          <DepoisDaPratica tipo="pulso" guardar={guardar} />
        </>
      )}
      <Cartao titulo={feito ? tr('Mais uma vez') : tr('O clique some. Você fica.')}>
        {!feito && <Texto>{tr('Bata junto com o metrônomo. Ele vai sumir e voltar. A ideia é ainda estar junto quando ele voltar.')}</Texto>}
        <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_PULSO[n].nome }))} valor={String(nivel)}
          aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
        <Texto suave>{tr('{0} O nível sugerido muda com as suas notas.', NIVEIS_PULSO[nivel].explica)}</Texto>
        <Texto forte>{andamentos[0]!.titulo ? tr('No tempo de qual música?') : tr('Em qual andamento?')}</Texto>
        <Pilulas opcoes={andamentos.map((a, i) => ({ valor: String(i), rotulo: nomeDoAndamento(a) }))} valor={String(qual)}
          aoEscolher={(v) => { setQual(Number(v)); setFeito(null); }} />
        {semSom && <Aviso>{tr('Este aparelho não toca o clique aqui. Abra o app no navegador para fazer este treino.')}</Aviso>}
        <AvisoDoAtraso />
        <Botao titulo={feito ? tr('Tentar de novo') : tr('Começar')} onPress={comecar} desabilitado={guardar.isPending} />
      </Cartao>
    </>
  );
}

const estilos = StyleSheet.create({
  pele: { minHeight: 220, borderRadius: 24, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: 12, borderWidth: 3, borderColor: cores.primariaClara },
  silencio: { borderColor: cores.primaria, borderStyle: 'dashed' },
  numero: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.primariaTexto },
  dica: { fontFamily: fontes.textoForte, fontSize: 17, color: cores.primariaTexto, textAlign: 'center' },
});
