import type { Mensagem, Origem } from '@mgb/protocolo';

export const DEMONSTRACOES = ['bateria', 'cordas', 'teclado'] as const;
export type Demonstracao = (typeof DEMONSTRACOES)[number];

export interface Toque { tempo: number; origem: Origem; nota: number; forca: number; duracao: number }

const bateria: Toque[] = Array.from({ length: 8 }, (_, i) => i / 2).flatMap((tempo) => {
  const t = (nota: number, forca: number): Toque => ({ tempo, origem: { instrumento: 'bateria' }, nota, forca, duracao: 0.25 });
  return [t(42, 70), ...(tempo === 0 || tempo === 2 ? [t(36, 110)] : []), ...(tempo === 1 || tempo === 3 ? [t(38, 100)] : [])];
});
/** Sol maior aberto (320003), da corda grave para a aguda, como numa batida para baixo. */
const cordas: Toque[] = [43, 47, 50, 55, 59, 67].map((nota, i) =>
  ({ tempo: i * 0.03, origem: { instrumento: 'corda', corda: 6 - i }, nota, forca: 100 - i * 4, duracao: 3 }));
const teclado: Toque[] = [60, 62, 64, 65].map((nota, tempo) => ({ tempo, origem: { instrumento: 'teclado' }, nota, forca: 90, duracao: 0.9 }));

/** Um compasso de 4/4 de cada instrumento. */
export const COMPASSO: Record<Demonstracao, Toque[]> = { bateria, cordas, teclado };

/**
 * Faz de conta que alguém está tocando. `erroMs` empurra cada nota para a frente ou para trás, para ver o app corrigir.
 * Devolve como parar; parar solta as notas presas.
 */
export function tocar(quem: Demonstracao, bpm: number, erroMs: number, enviar: (m: Mensagem) => void, sorteio = Math.random): () => void {
  const msPorTempo = 60_000 / bpm;
  const espera = new Set<NodeJS.Timeout>();
  const presas = new Map<string, () => void>();
  const inicio = performance.now();
  const daqui = (ms: number, fazer: () => void) => {
    const t = setTimeout(() => { espera.delete(t); fazer(); }, Math.max(0, inicio + ms - performance.now()));
    espera.add(t);
  };
  const compasso = (n: number) => {
    COMPASSO[quem].forEach(({ tempo, origem, nota, forca, duracao }, i) => {
      const ms = (n * 4 + tempo) * msPorTempo + (sorteio() * 2 - 1) * erroMs;
      const chave = `${n}/${i}`;
      daqui(ms, () => { presas.set(chave, () => enviar({ tipo: 'solta', origem, nota })); enviar({ tipo: 'toca', origem, nota, forca }); });
      daqui(ms + duracao * msPorTempo, () => { presas.get(chave)?.(); presas.delete(chave); });
    });
    daqui((n * 4 + 3.5) * msPorTempo, () => compasso(n + 1));
  };
  compasso(0);
  return () => {
    espera.forEach(clearTimeout);
    presas.forEach((solta) => solta());
    presas.clear();
  };
}
