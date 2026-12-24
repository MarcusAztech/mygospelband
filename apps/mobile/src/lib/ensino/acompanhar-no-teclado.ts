import { tr } from '@/lib/idioma';
import { type AcordeLido, lerAcorde } from '../musicas/acorde';
import { juntar } from '../prontidao-dados';
import type { SomDaBatida } from './batidas';
import { medida } from './compasso';
import { caminhoDosDedos } from './dedos-do-acorde';
import { type CompassoDaBanda, type JeitoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';

/** O que cada mão faz no teclado para acompanhar os acordes da pessoa. Sem som nem tela. */

export type JeitoDoTeclado = 'segurar' | 'por-tempo' | 'vai-e-vem' | 'quebrado';
export const JEITOS_DO_TECLADO: JeitoDoTeclado[] = ['segurar', 'por-tempo', 'vai-e-vem', 'quebrado'];

export interface Maos { esquerda: number; /** Do grave ao agudo. */ direita: number[] }
/** `tempo` e `dura` em pulsos do compasso. */
export interface ToqueDaMao { tempo: number; mao: 'E' | 'D'; notas: number[]; dura: number }

const NOTAS_NA_MAO = 4;
/** A esquerda fica na oitava abaixo do Dó central e a direita dele para cima: as mãos não se cruzam. */
const OITAVA_DA_ESQUERDA = 48, DO_CENTRAL = 60;

/** Os intervalos que a mão direita toca: acorde cheio perde primeiro o que não faz falta. */
function paraAMao({ intervalos, dispensaveis }: AcordeLido): number[] {
  const fora = new Set<number>();
  for (const i of dispensaveis) if (intervalos.length - fora.size > NOTAS_NA_MAO) fora.add(i);
  const ficam = intervalos.filter((i) => !fora.has(i));
  // A nota que dá nome ao acorde já está na esquerda.
  return ficam.length > NOTAS_NA_MAO ? ficam.slice(ficam.length - NOTAS_NA_MAO) : ficam;
}

/** As ordens do acorde a partir do Dó central, a primeira com a fundamental embaixo. */
function posicoes(lido: AcordeLido): number[][] {
  const classes = paraAMao(lido).map((i) => (lido.raiz + i) % 12);
  return classes.map((_, vez) => {
    const notas: number[] = [];
    for (const c of [...classes.slice(vez), ...classes.slice(0, vez)]) {
      let n = DO_CENTRAL + c;
      while (notas.length && n <= notas.at(-1)!) n += 12;
      notas.push(n);
    }
    return notas;
  });
}

/** O quanto a mão anda: cada nota nova até a mais próxima das que ela já segurava, e o contrário. */
function distancia(a: number[], b: number[]): number {
  const ate = (x: number[], y: number[]) => x.reduce((s, n) => s + Math.min(...y.map((m) => Math.abs(m - n))), 0);
  return ate(a, b) + ate(b, a);
}

/** `perto`: cada acorde na posição mais próxima do anterior. Sem isso, todos com a fundamental embaixo. */
export function maosDosAcordes(acordes: string[], perto: boolean): Maos[] {
  let antes: number[] | null = null;
  return acordes.map((a) => {
    const lido = lerAcorde(a)!;
    const todas = posicoes(lido);
    const direita: number[] = perto && antes ? todas.reduce((melhor, p) => (distancia(antes!, p) < distancia(antes!, melhor) ? p : melhor)) : todas[0]!;
    antes = direita;
    return { esquerda: OITAVA_DA_ESQUERDA + lido.baixo, direita };
  });
}

/** As notas da mão direita que não saem do lugar na troca. */
export const queFicam = (de: Maos, para: Maos) => de.direita.filter((n) => para.direita.includes(n));

/** O que cada mão faz para chegar ao próximo acorde. */
export function dizerTroca(de: Maos, para: Maos, nome: (nota: number) => string): string {
  const mesmaEsquerda = de.esquerda === para.esquerda;
  const ficam = queFicam(de, para).map(nome);
  const mesmaDireita = ficam.length === de.direita.length && ficam.length === para.direita.length;
  if (mesmaEsquerda && mesmaDireita) return tr('As duas mãos ficam onde estão.');
  const esquerda = mesmaEsquerda ? tr('A esquerda fica em {0}.', nome(para.esquerda)) : tr('A esquerda vai de {0} para {1}.', nome(de.esquerda), nome(para.esquerda));
  if (mesmaDireita) return tr('{0} A direita não sai do lugar.', esquerda);
  const caminho = caminhoDosDedos(de.direita, para.direita, nome);
  if (caminho) return tr('{0} Na direita: {1}.', esquerda, juntar(caminho));
  return `${esquerda} ${ficam.length ? tr('Na direita, {0} {1}.', ficam.length > 1 ? 'ficam' : 'fica', juntar(ficam)) : tr('A direita muda inteira.')}`;
}

/** Em que pulso cada mão toca. O quebrado divide o pulso em `divide` partes. */
const RITMOS: Record<CompassoDaBanda, { divide: number } & Record<Exclude<JeitoDoTeclado, 'quebrado'>, { E: number[]; D: number[] }>> = {
  '4/4': { divide: 2, segurar: { E: [0], D: [0] }, 'por-tempo': { E: [0, 2], D: [0, 1, 2, 3] }, 'vai-e-vem': { E: [0, 2], D: [1, 3] } },
  '3/4': { divide: 2, segurar: { E: [0], D: [0] }, 'por-tempo': { E: [0], D: [0, 1, 2] }, 'vai-e-vem': { E: [0], D: [1, 2] } },
  '6/8': { divide: 3, segurar: { E: [0], D: [0] }, 'por-tempo': { E: [0], D: [0, 1] }, 'vai-e-vem': { E: [0, 1], D: [1 / 3, 2 / 3, 4 / 3, 5 / 3] } },
};

export function toquesDoCompasso({ esquerda, direita }: Maos, jeito: JeitoDoTeclado, compasso: CompassoDaBanda): ToqueDaMao[] {
  const tempos = TEMPOS[compasso];
  const { divide, ...ritmos } = RITMOS[compasso];
  const por = (mao: 'E' | 'D', onde: number[], notas: number[]) => onde.map((tempo, i): ToqueDaMao => ({ tempo, mao, notas, dura: (onde[i + 1] ?? tempos) - tempo }));
  if (jeito !== 'quebrado') return [...por('E', ritmos[jeito].E, [esquerda]), ...por('D', ritmos[jeito].D, direita)];
  // Sobe e desce sem repetir as pontas: 1 2 3 2 1 2 3 2.
  const volta = [...direita, ...direita.slice(1, -1).reverse()];
  return [
    ...por('E', [0], [esquerda]),
    ...Array.from({ length: tempos * divide }, (_, i): ToqueDaMao => ({ tempo: i / divide, mao: 'D', notas: [volta[i % volta.length]!], dura: 1 / divide })),
  ];
}

/** As teclas do último toque que começou até este passo do compasso, das duas mãos. */
export function teclasDaVez(toques: ToqueDaMao[], compasso: CompassoDaBanda, passo: number): number[] {
  const noPasso = ({ tempo }: ToqueDaMao) => Math.round(tempo * medida(compasso).passosPorTempo);
  const ultimo = Math.max(...toques.map(noPasso).filter((p) => p <= passo));
  return toques.filter((t) => noPasso(t) === ultimo).flatMap((t) => t.notas);
}

const VOLUME = { E: 0.22, D: 0.36, uma: 0.2 };

/** A banda sem os acordes dela, com as duas mãos no lugar ou, quando a pessoa toca, sem nada. */
export function sonsDasMaos(acorde: string, toques: ToqueDaMao[], bpm: number, compasso: CompassoDaBanda, tocaAsMaos: boolean, jeito: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const tempo = 60 / bpm;
  return [
    ...sonsDoCompasso(acorde, bpm, compasso, 'acordes', jeito),
    ...(tocaAsMaos ? toques.flatMap(({ tempo: em, mao, notas, dura }) => notas.map((nota): SomDaBatida => (
      { nota, em: em * tempo, dura: dura * tempo * 0.95, volume: mao === 'E' ? VOLUME.E : notas.length > 1 ? VOLUME.D / notas.length : VOLUME.uma }))) : []),
  ];
}
