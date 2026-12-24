import { tr } from '@/lib/idioma';
import type { CompassoRitmo, FiguraRitmo } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { atrasoDoSom } from './atraso-do-som';
import { avaliarGolpes, type Golpes } from './avaliacao';
import { medida } from './compasso';
import { toquesDosGolpes } from './desenho-do-tempo';
import { faseDoPasso, type FaseDoRitmo, golpesDoRitmo, sonsDoRitmo } from './ler-ritmo';
import { audio, clique, tocarNota, tocarSons } from './som';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
/** Respiro antes do primeiro clique, em ms. */
const ANTES = 600;
/** A última nota ainda pode chegar um pouco tarde. */
const TOLERANCIA = 160;

/**
 * Uma tentativa de tocar um ritmo no tempo: contagem, a chamada (quando a pessoa repete em vez de ler) e a vez dela.
 * Guarda a última tentativa em `feito` e a melhor nota em `melhor`.
 */
export function useTomada({ compasso, bpm, compassos, comChamada = false }: { compasso: CompassoRitmo; bpm: number; compassos: FiguraRitmo[][]; comChamada?: boolean }) {
  const m = medida(compasso);
  const porPasso = 60_000 / bpm / m.passosPorTempo;
  const [fase, setFase] = useState<'parado' | FaseDoRitmo>('parado');
  const [passo, setPasso] = useState(0);
  const [feito, setFeito] = useState<Golpes | null>(null);
  const [melhor, setMelhor] = useState<number | null>(null);
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = useRef<(() => void) | null>(null);
  const golpes = golpesDoRitmo(compassos, compasso);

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
    parar.current = null;
    const ctx = audio();
    setSemSom(!ctx);
    // Sem som não há o que repetir.
    if (!ctx && comChamada) return;
    const passos = m.passosPorCompasso * compassos.length;
    const chamada = comChamada ? passos : 0;
    const antesDaVez = m.passosDaContagem + chamada;
    const inicio = performance.now() + atrasoDoSom() + ANTES + antesDaVez * porPasso;
    const noSom = (ctx?.currentTime ?? 0) + ANTES / 1000;
    for (let i = -antesDaVez; i < passos; i++) {
      const som = m.clique(i);
      if (som && ctx) clique(noSom + ((i + antesDaVez) * porPasso) / 1000, som === 'forte');
      timers.current.push(setTimeout(() => { setPasso(i); setFase(faseDoPasso(i, chamada)); }, inicio - performance.now() + i * porPasso));
    }
    if (chamada) {
      const daChamada = noSom + (m.passosDaContagem * porPasso) / 1000;
      const paradas = sonsDoRitmo(compassos.flat(), compasso, bpm).map((s) => tocarNota(s.nota, s.dura, daChamada + s.em));
      parar.current = () => paradas.forEach((p) => p());
    }
    toques.current = [];
    // Bater junto com a chamada ajuda a decorar: só conta o que vem perto da vez da pessoa.
    valendo.current = !chamada;
    if (chamada) timers.current.push(setTimeout(() => { valendo.current = true; }, inicio - performance.now() - Math.min(TOLERANCIA, porPasso / 2)));
    setFeito(null);
    setPasso(-antesDaVez);
    setFase('contando');
    timers.current.push(setTimeout(() => {
      valendo.current = false;
      timers.current = [];
      const r = avaliarGolpes(bpm, golpes, inicio, toques.current.map((t) => ({ t })));
      setFeito(r);
      setMelhor((antes) => Math.max(antes ?? 0, r.nota));
      setFase('parado');
    }, inicio - performance.now() + passos * porPasso + TOLERANCIA));
  };

  const ouvir = () => {
    parar.current?.();
    parar.current = tocarSons(sonsDoRitmo(compassos.flat(), compasso, bpm));
    if (!parar.current) setSemSom(true);
  };

  return { fase, numero: m.numero(passo), compassoAtual: fase === 'tocando' ? Math.floor(passo / m.passosPorCompasso) : null, cliques: m.cliquesDaContagem,
    feito, desenho: feito ? toquesDosGolpes(golpes, feito.desvios) : [], melhor, semSom, total: golpes.length, tocar, comecar, ouvir };
}

const DICA: Record<FaseDoRitmo, string> = { contando: tr('Prepare, só ouvindo'), ouvindo: tr('Escute o ritmo'), tocando: tr('Toque aqui ou na barra de espaço') };

/** Onde a pessoa bate, com o número da contagem. */
export function PeleDoRitmo({ fase, numero, tocar }: Pick<ReturnType<typeof useTomada>, 'numero' | 'tocar'> & { fase: FaseDoRitmo }) {
  const vez = fase === 'tocando';
  return (
    <View role="button" aria-label={tr('Tocar')} style={[estilos.pele, vez && estilos.vez, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); tocar(); }}>
      <Text style={[estilos.numero, vez && estilos.textoDaVez]}>{numero}</Text>
      <Text style={[estilos.dica, vez && estilos.textoDaVez]}>{DICA[fase]}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  pele: { minHeight: 150, borderRadius: 24, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: 12 },
  vez: { backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  dica: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto, textAlign: 'center' },
  textoDaVez: { color: cores.sobrePrimaria },
});
