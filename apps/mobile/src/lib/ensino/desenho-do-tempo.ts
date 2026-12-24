import { tr } from '@/lib/idioma';
import { TOLERANCIA_MS } from './avaliacao';

/** `desvio` em ms: negativo é adiantado, positivo é atrasado, nulo é o toque que faltou. */
export interface ToqueNoTempo { tempo: number; desvio: number | null; /** Era para tocar sem ouvir o clique. */ sozinho?: boolean }

/** Daqui em diante o ponto fica na beira: tanto faz o quanto. */
const BEIRA_MS = 150;

const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

const feitos = (toques: ToqueNoTempo[]) =>
  toques.flatMap(({ tempo, desvio }) => (desvio === null ? [] : [{ tempo, desvio }])).sort((a, b) => a.tempo - b.tempo);

/** Cada toque na ordem em que era para soar, em volta da linha do tempo certo. */
export function desenhoDoTempo(toques: ToqueNoTempo[], { largura, altura }: { largura: number; altura: number }) {
  const tempos = toques.map((t) => t.tempo);
  const primeiro = Math.min(...tempos), dura = Math.max(...tempos) - primeiro || 1;
  const y = (ms: number) => (altura / 2) * (1 + Math.max(-1, Math.min(1, ms / BEIRA_MS)));
  // Cada trecho sem clique vai de meio tempo antes do primeiro até meio tempo depois do último.
  const sombras: { x: number; largura: number }[] = [];
  toques.forEach(({ sozinho }, i) => {
    if (!sozinho || toques[i - 1]?.sozinho) return;
    const depois = toques.findIndex((t, k) => k > i && !t.sozinho);
    const ultimo = toques[(depois < 0 ? toques.length : depois) - 1]!;
    sombras.push({ x: ((toques[i]!.tempo - 0.5 - primeiro) / dura) * largura, largura: ((ultimo.tempo - toques[i]!.tempo + 1) / dura) * largura });
  });
  return {
    sombras,
    pontos: feitos(toques).map(({ tempo, desvio }) => ({ x: ((tempo - primeiro) / dura) * largura, y: y(desvio), certo: Math.abs(desvio) <= TOLERANCIA_MS })),
    faixa: { y: y(-TOLERANCIA_MS), altura: y(TOLERANCIA_MS) - y(-TOLERANCIA_MS) },
  };
}

/** Junta o erro de cada golpe, em ms, com o lugar em que ele era para soar. */
export const toquesDosGolpes = (golpes: { tempo: number }[], desvios: (number | null)[]): ToqueNoTempo[] =>
  golpes.map(({ tempo }, i) => ({ tempo, desvio: desvios[i] ?? null }));

/** Com menos toques do que isto, um só decide tudo. */
const MINIMO = 6;
/** Diferença entre o começo e o fim que já muda o andamento de quem toca junto. */
const MUDOU_MS = 30;

/** A música inteira tem toques demais para o quadro: fica um por compasso, o do meio deles. `tempo` vira o número do compasso, do zero. */
export function porCompasso(toques: ToqueNoTempo[], temposDoCompasso: number): ToqueNoTempo[] {
  const compassos = new Map<number, number[]>();
  for (const { tempo, desvio } of toques) {
    const c = Math.floor(tempo / temposDoCompasso + 0.01);
    compassos.set(c, [...(compassos.get(c) ?? []), ...(desvio === null ? [] : [desvio])]);
  }
  return [...compassos].map(([tempo, d]) => ({ tempo, desvio: d.length ? mediana(d) : null }));
}

/** O que a média esconde: começou de um jeito e terminou de outro. */
export function fraseDoCaminho(toques: ToqueNoTempo[]): string | null {
  const v = feitos(toques).map((t) => t.desvio);
  if (v.length < MINIMO) return null;
  const terco = Math.floor(v.length / 3);
  const mudou = mediana(v.slice(-terco)) - mediana(v.slice(0, terco));
  if (Math.abs(mudou) < MUDOU_MS) return null;
  return mudou < 0 ? tr('Você foi correndo: os últimos toques saíram mais cedo que os primeiros. Conte em voz alta até o fim.')
    : tr('Você foi ficando para trás: os últimos toques saíram mais tarde que os primeiros. Pense no próximo toque antes de ele chegar.');
}
