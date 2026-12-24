import { tr } from '@/lib/idioma';
import type { Exercicio, PecaBateria } from '@mgb/contratos';
import { medidaDoExercicio } from './compasso';
import { maosDaLevada } from './maos-da-levada';

type Levada = Extract<Exercicio, { tipo: 'levada' }>;
/** O que bate em cada peça: "D", "E", "D e E", "pé", ou vazio quando há mais de um jeito comum. */
export type PecasDaBateria = Partial<Record<PecaBateria, string>>;

/** As peças tocadas neste passo do compasso; com `passo` nulo, todas as que o compasso usa. */
export function pecasDoPasso(ex: Levada, compasso: number, passo: number | null): PecasDaBateria {
  const m = medidaDoExercicio(ex);
  const maos = maosDaLevada(ex.golpes);
  const quem: Partial<Record<PecaBateria, Set<string>>> = {};
  ex.golpes.forEach(({ tempo, peca }, i) => {
    // Terços de tempo não são exatos em ponto flutuante: compara pelo passo mais perto.
    const aqui = Math.round(tempo * m.passosPorTempo) - compasso * m.passosPorCompasso;
    if (passo === null ? aqui < 0 || aqui >= m.passosPorCompasso : aqui !== passo) return;
    const bate = peca === 'bumbo' ? tr('pé') : maos?.[i];
    (quem[peca] ??= new Set()).add(bate ?? '');
  });
  return Object.fromEntries(Object.entries(quem).map(([peca, bate]) => [peca, [...bate].sort().join(' e ')]));
}
