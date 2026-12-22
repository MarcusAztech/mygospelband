import { type ExercicioRitmo, inicios } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes, raio } from '../tema';
import { TicoDiz } from '../tico';
import { avaliarGolpes, type Golpes } from './avaliacao';
import { medida } from './compasso';
import { golpesDoRitmo, legenda, retornoDoRitmo, sonsDoRitmo } from './ler-ritmo';
import { CompassoEscrito, FiguraPequena } from './partitura-ritmo';
import { audio, clique, tocarSons } from './som';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
type De<T extends ExercicioRitmo['tipo']> = Extract<ExercicioRitmo, { tipo: T }>;
/** `aoTerminar` recebe nulo quando a pessoa pula. */
interface Props<T extends ExercicioRitmo['tipo']> { ex: De<T>; titulo: string; ultimo: boolean; aoTerminar: (nota: number | null) => void }

const proximo = (ultimo: boolean) => (ultimo ? 'Ver resultado' : 'Próximo');

/** Ler o ritmo escrito e tocar no tempo, com o dedo ou a barra de espaço. */
export function LerETocar({ ex, titulo, ultimo, aoTerminar }: Props<'tocar'>) {
  const m = medida(ex.compasso);
  const porPasso = 60_000 / ex.bpm / m.passosPorTempo;
  const [fase, setFase] = useState<'parado' | 'contando' | 'tocando'>('parado');
  const [passo, setPasso] = useState(0);
  const [feito, setFeito] = useState<Golpes | null>(null);
  const [melhor, setMelhor] = useState<number | null>(null);
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = useRef<(() => void) | null>(null);
  const golpes = golpesDoRitmo(ex.compassos, ex.compasso);

  const tocar = useCallback(() => { if (valendo.current) toques.current.push(performance.now()); }, []);
  useEffect(() => () => { timers.current.forEach(clearTimeout); parar.current?.(); }, []);
  useEffect(() => {
    if (fase === 'parado' || typeof window === 'undefined' || !window.addEventListener) return;
    const aoApertar = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) tocar();
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [fase, tocar]);

  const comecar = () => {
    parar.current?.();
    const ctx = audio();
    setSemSom(!ctx);
    const antes = 600;
    const contagem = m.passosDaContagem;
    const passos = m.passosPorCompasso * ex.compassos.length;
    const inicio = performance.now() + antes + contagem * porPasso;
    for (let i = -contagem; i < passos; i++) {
      const som = m.clique(i);
      if (som && ctx) clique(ctx.currentTime + (antes + (i + contagem) * porPasso) / 1000, som === 'forte');
      timers.current.push(setTimeout(() => { setPasso(i); if (i === 0) setFase('tocando'); }, inicio - performance.now() + i * porPasso));
    }
    toques.current = [];
    valendo.current = true;
    setFeito(null);
    setPasso(-contagem);
    setFase('contando');
    timers.current.push(setTimeout(() => {
      valendo.current = false;
      timers.current = [];
      const r = avaliarGolpes(ex.bpm, golpes, inicio, toques.current.map((t) => ({ t })));
      setFeito(r);
      setMelhor((antes) => Math.max(antes ?? 0, r.nota));
      setFase('parado');
    }, inicio - performance.now() + passos * porPasso + 160));
  };

  const parado = fase === 'parado';
  const atual = fase === 'tocando' ? Math.floor(passo / m.passosPorCompasso) : null;
  let de = 0;
  return (
    <Cartao titulo={titulo}>
      <Texto forte>Leia e toque no tempo</Texto>
      <View>
        {ex.compassos.map((figuras, i) => {
          const quantas = inicios(figuras).length;
          const desvios = feito?.desvios.slice(de, de + quantas);
          de += quantas;
          return <CompassoEscrito key={i} figuras={figuras} compasso={ex.compasso} mostrarFormula={i === 0} fim={i === ex.compassos.length - 1}
            desvios={desvios} apagado={atual !== null && atual !== i} />;
        })}
      </View>
      {parado && !feito && (
        <View style={estilos.legenda}>
          {legenda(ex.compassos.flat(), ex.compasso).map((l) => (
            <View key={l.texto} style={estilos.linhaLegenda}><FiguraPequena figura={l.figura} /><Text style={estilos.textoLegenda}>{l.texto}</Text></View>
          ))}
        </View>
      )}
      {!parado && (
        <View role="button" aria-label="Tocar" style={[estilos.pele, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); tocar(); }}>
          <Text style={estilos.numero}>{m.numero(passo)}</Text>
          <Text style={estilos.dica}>{fase === 'contando' ? 'Prepare, só ouvindo' : 'Toque aqui ou na barra de espaço'}</Text>
        </View>
      )}
      {semSom && <Aviso>Este aparelho não toca o clique aqui. Siga o número que aparece na contagem.</Aviso>}
      {parado && feito && (
        <View accessibilityLiveRegion="polite" style={{ gap: espaco.p }}>
          <TicoDiz humor={feito.nota >= 80 ? 'animado' : 'desconfiado'}>{`Nota ${feito.nota}. ${retornoDoRitmo(feito, golpes.length)}`}</TicoDiz>
          <Texto suave>✓ no tempo, ← adiantada, → atrasada, ○ faltou. Vale a sua melhor nota.</Texto>
        </View>
      )}
      {parado && <Botao variante={feito ? 'secundario' : 'primario'} titulo={feito ? 'Tentar de novo' : `Começar (${m.cliquesDaContagem} cliques antes)`} onPress={comecar} />}
      {parado && feito && (
        <>
          <Botao secundario titulo="Ouvir como é" onPress={() => {
            parar.current?.();
            parar.current = tocarSons(sonsDoRitmo(ex.compassos.flat(), ex.compasso, ex.bpm));
            if (!parar.current) setSemSom(true);
          }} />
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(melhor)} />
        </>
      )}
    </Cartao>
  );
}

const MARCA = { certa: '✓', errada: '✕' };

/** Ouvir um compasso e achar qual dos três escritos tocou. */
export function OuvirEAchar({ ex, titulo, ultimo, aoTerminar }: Props<'ouvir'>) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [resposta, setResposta] = useState<number | null>(null);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);

  const ouvir = (opcao: number) => {
    parar.current?.();
    const ctx = audio();
    if (!ctx) return setSemSom(true);
    const m = medida(ex.compasso);
    const porPasso = 60 / ex.bpm / m.passosPorTempo;
    // Um compasso de contagem situa o ouvido; sem ele não dá para saber onde fica o 1.
    const espera = m.passosPorCompasso * porPasso;
    parar.current = tocarSons([
      ...Array.from({ length: m.passosPorCompasso * 2 }, (_, i) => i).flatMap((i) => {
        const som = m.clique(i);
        return som ? [{ nota: som === 'forte' ? 96 : 89, em: i * porPasso, dura: 0.12, volume: 0.1 }] : [];
      }),
      ...sonsDoRitmo(ex.opcoes[opcao]!, ex.compasso, ex.bpm).map((s) => ({ ...s, em: s.em + espera })),
    ]);
    setOuviu(true);
  };

  return (
    <Cartao titulo={titulo}>
      <Texto forte>Qual destes ritmos tocou?</Texto>
      <Texto suave>Primeiro vem um compasso só de contagem, depois o ritmo.</Texto>
      <Botao variante="ambar" titulo={ouviu ? 'Ouvir de novo' : 'Ouvir'} onPress={() => ouvir(ex.certa)} />
      {semSom && (
        <>
          <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para fazer este exercício.</Aviso>
          <Botao secundario titulo="Pular" onPress={() => aoTerminar(null)} />
        </>
      )}
      {ex.opcoes.map((figuras, i) => {
        const sinal = resposta === null ? null : i === ex.certa ? 'certa' as const : i === resposta ? 'errada' as const : null;
        const estado = sinal === 'certa' ? ', a certa' : sinal === 'errada' ? ', a sua resposta, errada' : '';
        return (
          <Pressable key={i} accessibilityRole="button" disabled={!ouviu} aria-disabled={!ouviu}
            accessibilityLabel={`${resposta === null ? '' : 'Ouvir '}Ritmo ${i + 1}${estado}`}
            onPress={() => (resposta === null ? setResposta(i) : ouvir(i))}
            style={({ pressed }) => [estilos.opcao, !ouviu && { opacity: 0.6 }, sinal && estilos[sinal], pressed && { backgroundColor: cores.primariaClara }]}>
            <View style={{ flex: 1 }}><CompassoEscrito figuras={figuras} compasso={ex.compasso} mostrarFormula /></View>
            {sinal && <Text style={[estilos.marca, { color: sinal === 'certa' ? cores.certo : cores.alerta }]}>{MARCA[sinal]}</Text>}
          </Pressable>
        );
      })}
      {resposta !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{resposta === ex.certa ? 'Isso! Era esse mesmo.' : `Quase. Era o ritmo ${ex.certa + 1}.`}</Texto>
          <Texto suave>Toque em cada um para comparar o som.</Texto>
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(resposta === ex.certa ? 100 : 0)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  legenda: { gap: 4 },
  linhaLegenda: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  textoLegenda: { flexShrink: 1, fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  pele: { minHeight: 150, borderRadius: 24, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: 12 },
  numero: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  dica: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto, textAlign: 'center' },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, padding: 8, borderRadius: raio.cartao, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
  marca: { fontFamily: fontes.textoForte, fontSize: 18 },
});
