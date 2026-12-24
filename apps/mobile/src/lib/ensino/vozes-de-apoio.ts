import { tr } from '@/lib/idioma';
import { type AcordeLido, lerAcorde } from '../musicas/acorde';
import type { SomDaBatida } from './batidas';
import { type CompassoDaBanda, type JeitoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';

/** Três vozes de apoio para os acordes da pessoa, cada uma andando o mínimo. Sem som nem tela. */

/** Na ordem das notas: da mais grave à mais aguda. */
export type VozDeApoio = 'grave' | 'meio' | 'aguda';
export const VOZES_DE_APOIO: VozDeApoio[] = ['grave', 'meio', 'aguda'];
export type Registro = 'agudas' | 'graves';

/** Onde se canta junto sem forçar, para as vozes agudas. As graves cantam uma oitava abaixo. */
const DE = 59, ATE = 74;
const MEIO = (DE + ATE) / 2;

/** As três notas que valem a pena cantar. A que dá nome ao acorde sai primeiro: o baixo já toca, e perto da sétima ela briga. */
export function tresNotas({ raiz, intervalos, dispensaveis }: AcordeLido): number[] {
  const fora = new Set<number>();
  for (const i of [0, ...dispensaveis]) if (intervalos.length - fora.size > 3) fora.add(i);
  const ficam = intervalos.filter((i) => !fora.has(i)).slice(-3);
  return ficam.map((i) => (raiz + i) % 12);
}

/** Todo jeito de as três caberem na região, juntas. Acorde de duas notas repete uma delas na oitava. */
function lugares(classes: number[]): number[][] {
  const cabem: number[][] = [];
  for (let grave = DE; grave <= ATE; grave++) {
    if (!classes.includes(grave % 12)) continue;
    const notas = [grave];
    for (let n = grave + 1; n <= ATE && notas.length < 3; n++) if (classes.includes(n % 12)) notas.push(n);
    if (notas.length === 3) cabem.push(notas);
  }
  return cabem;
}

export function vozesDosAcordes(acordes: string[], registro: Registro): number[][] {
  let antes: number[] | null = null;
  return acordes.map((a) => {
    const custo = (v: number[]) => (antes ? v.reduce((s, n, i) => s + Math.abs(n - antes![i]!), 0) : Math.abs(v[1]! - MEIO));
    const vozes = lugares(tresNotas(lerAcorde(a)!)).reduce((melhor, v) => (custo(v) < custo(melhor) ? v : melhor));
    antes = vozes;
    return vozes;
  }).map((v) => (registro === 'graves' ? v.map((n) => n - 12) : v));
}

/** "sobe meio tom", "desce 1 tom e meio", "fica". */
export function fraseDoPasso(de: number, para: number): string {
  const semitons = Math.abs(para - de);
  if (!semitons) return 'fica';
  const tons = Math.floor(semitons / 2);
  const quanto = [tons && `${tons} ${tons > 1 ? 'tons' : 'tom'}`, semitons % 2 && (tons ? 'meio' : tr('meio tom'))].filter(Boolean).join(' e ');
  return `${para > de ? 'sobe' : 'desce'} ${quanto}`;
}

export type QuemCanta = 'todas' | 'minha' | 'outras';

/** A banda inteira, mais as vozes pedidas, seguradas no compasso. `minha` é a posição em `VOZES_DE_APOIO`. */
export function sonsComAsVozes(acorde: string, vozes: number[], minha: number, bpm: number, compasso: CompassoDaBanda, quem: QuemCanta, jeito: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const dura = (60 / bpm) * TEMPOS[compasso] * 0.95;
  return [
    ...sonsDoCompasso(acorde, bpm, compasso, 'acordes', jeito),
    ...vozes.flatMap((nota, i): SomDaBatida[] => ((quem === 'minha' && i !== minha) || (quem === 'outras' && i === minha) ? [] : [{ nota, em: 0, dura, volume: quem === 'todas' && i !== minha ? 0.12 : 0.2 }])),
  ];
}
