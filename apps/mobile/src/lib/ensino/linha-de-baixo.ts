import { AFINACAO_BAIXO, type AcordeLido, lerAcorde } from '../musicas/acorde';
import { nomeNaAula, nomeNota } from './avaliacao';
import type { SomDaBatida } from './batidas';
import { type CompassoDaBanda, type JeitoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';

/** Uma linha de baixo para os acordes que a pessoa escreveu, com o que as aulas ensinam. Sem som nem tela. */

export type EstiloDaLinha = 'fundamental' | 'quinta' | 'oitava' | 'passagem';
export const ESTILOS_DA_LINHA: EstiloDaLinha[] = ['fundamental', 'quinta', 'oitava', 'passagem'];

export interface NotaDaLinha { tempo: number; nota: number; /** 1 é a mais fina. */ corda: number; casa: number; nome: string; /** Leva ao próximo acorde. */ passagem: boolean }
type Papel = 'fundamental' | 'quinta' | 'oitava' | 'passagem';

/** Em que pulso cai cada nota. A fundamental vem sempre no 1. */
const RITMOS: Record<CompassoDaBanda, Record<EstiloDaLinha, [number, Papel][]>> = {
  '4/4': {
    fundamental: [[0, 'fundamental'], [2, 'fundamental']], quinta: [[0, 'fundamental'], [2, 'quinta']],
    oitava: [[0, 'fundamental'], [2, 'oitava'], [3, 'quinta']], passagem: [[0, 'fundamental'], [2, 'fundamental'], [3, 'passagem']],
  },
  '3/4': {
    fundamental: [[0, 'fundamental']], quinta: [[0, 'fundamental'], [2, 'quinta']],
    oitava: [[0, 'fundamental'], [1, 'oitava'], [2, 'quinta']], passagem: [[0, 'fundamental'], [2, 'passagem']],
  },
  '6/8': {
    fundamental: [[0, 'fundamental'], [1, 'fundamental']], quinta: [[0, 'fundamental'], [1, 'quinta']],
    oitava: [[0, 'fundamental'], [1, 'oitava'], [5 / 3, 'quinta']], passagem: [[0, 'fundamental'], [1, 'fundamental'], [5 / 3, 'passagem']],
  },
};

const MI = AFINACAO_BAIXO[0]!, LA = AFINACAO_BAIXO[1]!;
type Lugar = Pick<NotaDaLinha, 'nota' | 'corda' | 'casa'>;
/** Nas duas cordas grossas, como nas aulas: dali saem a quinta e a oitava com a mesma forma. */
const nasGrossas = (nota: number): Lugar => (nota < LA ? { nota, corda: 4, casa: nota - MI } : { nota, corda: 3, casa: nota - LA });
const resto = (n: number) => ((n % 12) + 12) % 12;

/** Da fundamental, a quinta fica uma corda acima, duas casas à frente; outros intervalos andam a partir dali. */
function outraNota({ nota, corda, casa }: Lugar, intervalo: number): Lugar {
  // Longe demais para cima: a mesma nota fica logo abaixo.
  if (intervalo > 8 && nota + intervalo - 12 >= MI) return nasGrossas(nota + intervalo - 12);
  return intervalo < 5 ? { nota: nota + intervalo, corda, casa: casa + intervalo } : { nota: nota + intervalo, corda: corda - 1, casa: casa + intervalo - 5 };
}

const quintaDe = ({ intervalos }: AcordeLido) => [7, 6, 8].find((i) => intervalos.includes(i)) ?? 7;

const MAIOR = [0, 2, 4, 5, 7, 9, 11];
/** A escala maior que mais cabe nos acordes. No empate, a do primeiro acorde. */
function escalaDosAcordes(lidos: AcordeLido[]): Set<number> {
  const notas = new Set(lidos.flatMap((l) => l.intervalos.map((i) => (l.raiz + i) % 12)));
  const primeiro = lidos[0]!;
  const casa = primeiro.intervalos.includes(3) ? (primeiro.raiz + 3) % 12 : primeiro.raiz;
  const escalas = Array.from({ length: 12 }, (_, i) => new Set(MAIOR.map((g) => (casa + i + g) % 12)));
  const cabem = (e: Set<number>) => [...notas].filter((n) => e.has(n)).length;
  return escalas.reduce((melhor, e) => (cabem(e) > cabem(melhor) ? e : melhor));
}

/** A vizinha da próxima nota, do lado de onde o baixo vem: a do tom ou, sem nenhuma, a de meio tom. Nula quando não há espaço entre as duas. */
function passagemPara(de: number, para: number, escala: Set<number>): number | null {
  if (Math.abs(para - de) <= 2) return null;
  const lado = para > de ? -1 : 1;
  const vizinhas = [para + lado, para + 2 * lado];
  return vizinhas.find((n) => escala.has(n % 12)) ?? vizinhas[0]!;
}

/** Quando o acorde dura menos que o compasso: a entrada e, se cabe, a nota do estilo no último pulso dele. */
function ritmoCurto(estilo: EstiloDaLinha, dura: number): [number, Papel][] {
  return dura < 2 || estilo === 'fundamental' ? [[0, 'fundamental']] : [[0, 'fundamental'], [dura - 1, estilo]];
}

/** Uma lista por acorde, com o tempo contado da entrada dele; o último prepara a volta ao primeiro. `duras` em pulsos; sem ela, cada um dura um compasso. */
export function linhaDeBaixo(acordes: string[], estilo: EstiloDaLinha, compasso: CompassoDaBanda, duras?: number[]): NotaDaLinha[][] {
  const lidos = acordes.map((a) => lerAcorde(a)!);
  if (!lidos.length) return [];
  const escala = escalaDosAcordes(lidos);
  const comBemol = acordes.some((a) => /^[A-G]b|\/[A-G]b/.test(a));
  const lugares = lidos.map((l) => nasGrossas(MI + resto(l.baixo - MI)));
  return lidos.map((lido, i) => {
    const aqui = lugares[i]!;
    const seguinte = (i + 1) % lidos.length;
    const nomear = (n: number) => lido.nomes[n % 12] ?? lidos[seguinte]!.nomes[n % 12] ?? (comBemol ? nomeNota : nomeNaAula)(n);
    // Com barra, o baixo já é outra nota: quem completa o acorde é a que dá nome a ele.
    const segunda = outraNota(aqui, lido.baixo === lido.raiz ? quintaDe(lido) : resto(lido.raiz - lido.baixo));
    const ponte = passagemPara(aqui.nota, lugares[seguinte]!.nota, escala);
    const mesmaNota = aqui.nota === lugares[seguinte]!.nota;
    const lugar = (papel: Papel): Lugar => {
      if (papel === 'fundamental') return aqui;
      if (papel === 'oitava') return { nota: aqui.nota + 12, corda: aqui.corda - 2, casa: aqui.casa + 2 };
      if (papel === 'quinta') return segunda;
      return ponte !== null ? nasGrossas(ponte) : mesmaNota ? aqui : segunda;
    };
    const dura = duras?.[i] ?? TEMPOS[compasso];
    return (dura < TEMPOS[compasso] ? ritmoCurto(estilo, dura) : RITMOS[compasso][estilo]).map(([tempo, papel]) => {
      const l = lugar(papel);
      return { ...l, tempo, nome: nomear(l.nota), passagem: papel === 'passagem' && ponte !== null };
    });
  });
}

const VOLUME = 0.3;

/** A banda sem o baixo dela, com a linha no lugar ou, quando a pessoa toca, sem nada. */
export function sonsComALinha(acorde: string, linha: NotaDaLinha[], bpm: number, compasso: CompassoDaBanda, tocaLinha: boolean, jeito: JeitoDaBanda = 'comum'): SomDaBatida[] {
  const tempo = 60 / bpm;
  return [
    ...sonsDoCompasso(acorde, bpm, compasso, 'baixo', jeito),
    ...(tocaLinha ? linha.map((n, i): SomDaBatida => ({ nota: n.nota, em: n.tempo * tempo, dura: ((linha[i + 1]?.tempo ?? TEMPOS[compasso]) - n.tempo) * tempo * 0.9, volume: VOLUME })) : []),
  ];
}

/** Que nota da linha soa neste pulso do compasso. */
export const notaNaVez = (linha: NotaDaLinha[], tempo: number) => linha.reduce((qual, n, i) => (n.tempo <= tempo + 0.01 ? i : qual), 0);

const DEDOS = 4;

/** O dedo de cada nota do acorde (nulo na corda solta), ou nulo quando a mão precisa andar. Na mesma casa, a corda mais fina fica com o dedo seguinte. */
export function dedosDaLinha(notas: Pick<NotaDaLinha, 'corda' | 'casa'>[]): (number | null)[] | null {
  const apertadas = notas.filter((n) => n.casa > 0);
  if (!apertadas.length) return notas.map(() => null);
  const comIndicadorEm = (primeira: number) => notas.map(({ corda, casa }) => (casa === 0 ? null
    : casa - primeira + 1 + new Set(apertadas.filter((n) => n.casa === casa && n.corda > corda).map((n) => n.corda)).size));
  const cabe = (dedos: (number | null)[]) => {
    const lugares = new Map(notas.flatMap(({ corda, casa }, i) => (dedos[i] ? [[`${corda}/${casa}`, dedos[i]]] : [])));
    return Math.max(...lugares.values()) <= DEDOS && new Set(lugares.values()).size === lugares.size;
  };
  // No começo do braço a mão fica na 1ª casa, como nas aulas, se os dedos bastarem.
  const casas = apertadas.map((n) => n.casa);
  return [...(Math.max(...casas) <= DEDOS ? [1] : []), Math.min(...casas)].map(comIndicadorEm).find(cabe) ?? null;
}
