import { tr } from '@/lib/idioma';
import { type Exercicio, PecaBateria } from '@mgb/contratos';
import { NOME_PECA } from '../bateria';
import { medidaDoExercicio } from '../compasso';
import { maosDaLevada } from '../maos-da-levada';
import { pecasDoPasso } from '../pecas-do-passo';
import type { Mao } from '../rudimentos';

export type Levada = Extract<Exercicio, { tipo: 'levada' }>;
/** `peca` nula: a mão descansa, porque não toca nada neste exercício. */
export interface Baqueta {
  peca: PecaBateria | null;
  bate: boolean;
  /** Onde a baqueta espera o próximo toque: alta para o forte, baixa para o fraco. Sem isto, no meio. */
  altura?: 'alta' | 'baixa';
}
/** Mão nula: há mais de um jeito comum de dividir, e o desenho não escolhe. */
export interface PoseNaBateria { D: Baqueta | null; E: Baqueta | null; pe: boolean; acesas: PecaBateria[] }

/** O que cada mão e o pé fazem neste passo. Quem não bate já espera em cima da próxima peça. */
export function baquetasNoPasso(ex: Levada, compasso: number, passo: number | null): PoseNaBateria {
  const m = medidaDoExercicio(ex);
  const aqui = compasso * m.passosPorCompasso + (passo ?? 0);
  const maos = maosDaLevada(ex.golpes);
  const acesas = passo === null ? [] : (Object.keys(pecasDoPasso(ex, compasso, passo)) as PecaBateria[]);
  const daMao = (mao: Mao): Baqueta | null => {
    if (!maos) return null;
    const golpes = ex.golpes.map(({ tempo, peca }, i) => ({ peca, mao: maos[i], em: Math.round(tempo * m.passosPorTempo) }))
      .filter((g) => g.mao === mao).sort((a, b) => a.em - b.em);
    const vez = golpes.find((g) => g.em >= aqui) ?? golpes[0];
    return { peca: vez?.peca ?? null, bate: passo !== null && vez?.em === aqui };
  };
  return { D: daMao('D'), E: daMao('E'), pe: acesas.includes('bumbo'), acesas };
}

/** Exercício de mão: tudo na caixa. A altura vem do próximo toque de cada mão, que é o que faz o acento soar. */
export function baquetasNoRudimento(maos: Mao[], acentos: number[], passo: number | null): PoseNaBateria {
  const daMao = (mao: Mao): Baqueta => {
    const bate = passo !== null && maos[passo] === mao;
    const comeco = passo === null ? 0 : passo + 1;
    const proximo = maos.map((_, i) => (comeco + i) % maos.length).find((i) => maos[i] === mao);
    return { peca: 'caixa', bate, altura: proximo !== undefined && acentos.includes(proximo) ? 'alta' : 'baixa' };
  };
  return { D: daMao('D'), E: daMao('E'), pe: false, acesas: passo === null ? [] : ['caixa'] };
}

const COM: Record<string, string> = { D: tr('com a direita'), E: tr('com a esquerda'), 'D e E': tr('com as duas mãos'), 'pé': tr('com o pé') };

/** Para o leitor de tela: o compasso inteiro, que não muda a cada toque. */
export function dizerBateria(ex: Levada, compasso: number): string {
  const pecas = pecasDoPasso(ex, compasso, null);
  const ditas = PecaBateria.options.filter((p) => p in pecas).map((p) => [NOME_PECA[p].toLowerCase(), COM[pecas[p]!]].filter(Boolean).join(' '));
  return ditas.length ? tr('Neste compasso: {0}.', ditas.join(', ')) : '';
}
