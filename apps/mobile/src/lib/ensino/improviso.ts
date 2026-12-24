import { tr } from '@/lib/idioma';
import { transporAcorde } from '@mgb/contratos';
import { lerAcorde, notasNoTeclado } from '../musicas/acorde';
import type { SomDaBatida } from './batidas';

/** O acompanhamento para improvisar com a escala, sem som nem tela. */

export type CompassoDaBanda = '4/4' | '3/4' | '6/8';
/** Pulsos de cada compasso. No 6/8 o pulso é a semínima pontuada. */
export const TEMPOS: Record<CompassoDaBanda, number> = { '4/4': 4, '3/4': 3, '6/8': 2 };
/** O quanto a banda enche: da calma, sem caixa, à animada. */
export type JeitoDaBanda = 'comum' | 'calma' | 'larga' | 'animada';
/** Em que pulso cai cada peça, e em quantas partes o chimbal divide o pulso. O baixo toca sempre junto com o bumbo. */
interface Levada { bumbo: number[]; caixa: number[]; baixo: number[]; divide: 1 | 2 | 3 }
const LEVADAS: Record<CompassoDaBanda, Partial<Record<JeitoDaBanda, Levada>> & { comum: Levada }> = {
  '4/4': {
    comum: { bumbo: [0, 2], caixa: [1, 3], baixo: [0, 2], divide: 2 },
    calma: { bumbo: [0], caixa: [], baixo: [0], divide: 1 },
    larga: { bumbo: [0], caixa: [2], baixo: [0], divide: 2 },
    animada: { bumbo: [0, 1, 2, 3], caixa: [1, 3], baixo: [0, 1, 2, 3], divide: 2 },
  },
  '3/4': {
    comum: { bumbo: [0], caixa: [1, 2], baixo: [0], divide: 2 },
    calma: { bumbo: [0], caixa: [], baixo: [0], divide: 1 },
    animada: { bumbo: [0, 1.5], caixa: [2], baixo: [0, 1.5], divide: 2 },
  },
  '6/8': {
    comum: { bumbo: [0], caixa: [1], baixo: [0, 1], divide: 3 },
    calma: { bumbo: [0], caixa: [], baixo: [0], divide: 1 },
    animada: { bumbo: [0, 5 / 3], caixa: [1], baixo: [0, 1, 5 / 3], divide: 3 },
  },
};
export const JEITOS: JeitoDaBanda[] = ['calma', 'comum', 'larga', 'animada'];
export const jeitosDe = (compasso: CompassoDaBanda) => JEITOS.filter((j) => LEVADAS[compasso][j]);

export type ParteDaBanda = 'bateria' | 'baixo' | 'acordes';

/** Cliques antes de a banda entrar. Um compasso, ou dois no 6/8, que sozinho seria curto demais. */
export const contagemDe = (compasso: CompassoDaBanda) => (compasso === '6/8' ? 2 : 1) * TEMPOS[compasso];

/** Só acordes do próprio tom: nenhuma nota da escala fica errada. Escritos em Dó maior e em Lá menor. */
const EM_DO = [['C', 'G', 'Am', 'F'], ['Am', 'F', 'C', 'G'], ['C', 'F', 'C', 'G']];
const EM_LA_MENOR = [['Am', 'F', 'C', 'G'], ['Am', 'G', 'F', 'G'], ['Am', 'Dm', 'Am', 'Em']];

/** Leva para o tom o que está escrito em Dó maior ou, se o tom é menor, em Lá menor. */
export function levarAoTom(tom: string, { emDo, emLaMenor }: { emDo: string[][]; emLaMenor: string[][] }): string[][] {
  const menor = tom.endsWith('m');
  const semitons = (lerAcorde(tom)!.raiz - (menor ? 9 : 0) + 12) % 12;
  return (menor ? emLaMenor : emDo).map((c) => c.map((acorde) => (semitons ? transporAcorde(acorde, semitons, tom) : acorde)));
}

export const caminhosDoTom = (tom: string) => levarAoTom(tom, { emDo: EM_DO, emLaMenor: EM_LA_MENOR });

/** Mais de um acorde no mesmo compasso viaja num texto só: "G_D". */
const NO_MESMO = '_';
export const acordesDoCompasso = (compasso: string) => compasso.split(NO_MESMO);
export const juntarNoCompasso = (acordes: string[]) => acordes.join(NO_MESMO);

/** Em que tempo entra cada acorde do compasso. A cifra não diz: dois dividem ao meio, e o que sobra fica com o primeiro. */
export function entradasDosAcordes(quantos: number, tempos: number): number[] {
  if (quantos > tempos) return Array.from({ length: quantos }, (_, i) => (i * tempos) / quantos);
  if (quantos === 2) return [0, Math.ceil(tempos / 2)];
  return Array.from({ length: quantos }, (_, i) => (i ? tempos - quantos + i : 0));
}

/** Um compasso: bateria, baixo e o acorde por baixo, sem cobrir quem toca. Jeito que o compasso não tem vira o comum. `fora` é a parte que a pessoa faz no lugar da banda. */
export function sonsDoCompasso(acorde: string, bpm: number, compasso: CompassoDaBanda = '4/4', fora: ParteDaBanda | null = null, jeito: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const tempo = 60 / bpm;
  const tempos = TEMPOS[compasso];
  const levada = LEVADAS[compasso][jeito] ?? LEVADAS[compasso].comum;
  const lidos = acordesDoCompasso(acorde).map((a) => lerAcorde(a)!);
  const entradas = entradasDosAcordes(lidos.length, tempos);
  // O baixo marca cada troca, mesmo onde a levada não tocaria.
  const doBaixo = [...new Set([...levada.baixo, ...entradas])].sort((a, b) => a - b);
  const baixoEm = (t: number) => 28 + ((lidos[entradas.findLastIndex((e) => e <= t)]!.baixo - 28) % 12 + 12) % 12;
  const duraBaixo = (i: number) => ((doBaixo[i + 1] ?? tempos) - doBaixo[i]!) * 0.9;
  const pecas = (peca: 'bumbo' | 'caixa' | 'chimbal', onde: number[], volume: number) => onde.map((t) => ({ peca, em: t * tempo, volume }));
  const partes: Record<ParteDaBanda, SomDaBatida[]> = {
    acordes: lidos.flatMap((lido, i) => notasNoTeclado(lido).map((nota) => ({ nota: nota > 67 ? nota - 12 : nota, em: entradas[i]! * tempo, dura: ((entradas[i + 1] ?? tempos) - entradas[i]!) * tempo, volume: 0.05 }))),
    baixo: doBaixo.map((t, i) => ({ nota: baixoEm(t), em: t * tempo, dura: duraBaixo(i) * tempo, volume: 0.22 })),
    bateria: [
      ...pecas('bumbo', levada.bumbo, 0.6), ...pecas('caixa', levada.caixa, 0.5),
      ...pecas('chimbal', Array.from({ length: tempos * levada.divide }, (_, i) => i / levada.divide), 0.25),
    ],
  };
  return (['acordes', 'baixo', 'bateria'] as const).flatMap((parte) => (parte === fora ? [] : partes[parte]));
}

/** Até onde a banda acelera sozinha. */
export const MAIS_RAPIDO = 160;

export interface PlanoDaBanda {
  bpm: number;
  /** Quanto o andamento sobe a cada volta inteira da sequência; zero não sobe. */
  sobe: number;
  /** Compassos em cada volta. */
  porVolta: number;
  tempos: number;
  /** Até onde sobe, se for menos que `MAIS_RAPIDO`. */
  ate?: number;
}

/** Andamento da volta `v`, contada a partir de zero. */
const bpmDaVolta = ({ bpm, sobe, ate = MAIS_RAPIDO }: PlanoDaBanda, v: number) => Math.max(bpm, Math.min(ate, bpm + v * sobe));
const duracao = (p: PlanoDaBanda, v: number) => (p.tempos * 60) / bpmDaVolta(p, v);

/** Quando começa o compasso `n`, contado do começo da banda, e em que andamento. */
export function compassoDaBandaEm(p: PlanoDaBanda, n: number): { em: number; bpm: number } {
  const volta = Math.floor(n / p.porVolta);
  let em = (n % p.porVolta) * duracao(p, volta);
  for (let v = 0; v < volta; v++) em += p.porVolta * duracao(p, v);
  return { em, bpm: bpmDaVolta(p, volta) };
}

/** O compasso que soa neste instante; -1 antes de a banda entrar. */
export function compassoNoInstante(p: PlanoDaBanda, t: number): number {
  if (t < 0) return -1;
  let volta = 0;
  let resta = t;
  for (let dura = p.porVolta * duracao(p, 0); resta >= dura; dura = p.porVolta * duracao(p, volta)) { resta -= dura; volta += 1; }
  return volta * p.porVolta + Math.min(p.porVolta - 1, Math.floor(resta / duracao(p, volta)));
}

/** As notas do acorde que estão na escala desenhada (`classes`, de 0 a 11). */
export function classesParaDescansar(acorde: string, classes: number[]): number[] {
  const { raiz, intervalos } = lerAcorde(acorde)!;
  return intervalos.map((i) => (raiz + i) % 12).filter((n) => classes.includes(n));
}

/** As mesmas, em palavras. */
export function notasParaDescansar(acorde: string, classes: number[]): string {
  const { nomes } = lerAcorde(acorde)!;
  const notas = classesParaDescansar(acorde, classes).map((n) => nomes[n]!);
  return notas.length > 1 ? `${notas.slice(0, -1).join(', ')}${tr(' ou ')}${notas.at(-1)}` : notas.join('');
}
