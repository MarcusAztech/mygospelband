import { FAIXAS, HERTZ, SALTO, type Matriz } from './cqt.js';

/** Um acorde soando, em segundos. `nome` nulo = nenhum acorde (silêncio, só bateria). */
export interface TrechoDeAcorde { em: number; ate: number; nome: string | null; raiz: number; menor: boolean }

/** O modelo olha 252 das 288 faixas. */
const PULA = 18;
export const FAIXAS_DO_MODELO = 252;
/** Tríade (73), baixo (13), sétima (4), nona (4), décima primeira (3), décima terceira (3). */
export const SAIDAS = 100;
const BAIXO = 73;
const EXTRAS = [86, 90, 94, 97] as const;

export function entradaDoModelo(r: Matriz): Float32Array {
  const saida = new Float32Array(r.linhas * FAIXAS_DO_MODELO);
  for (let q = 0; q < r.linhas; q += 1) saida.set(r.dados.subarray(q * FAIXAS + PULA, q * FAIXAS + PULA + FAIXAS_DO_MODELO), q * FAIXAS_DO_MODELO);
  return saida;
}

/** Como se escreve no Brasil, tríade (posição em Dó), distância do baixo e as quatro notas a mais. A lista de acordes é a do lv-chordia. */
const TIPOS: [sufixo: string, triade: number, baixo: number, extras: [number, number, number, number]][] = [
  ['', 1, 0, [0, 0, 0, 0]], ['m', 13, 0, [0, 0, 0, 0]], ['aug', 61, 0, [0, 0, 0, 0]], ['dim', 49, 0, [0, 0, 0, 0]],
  ['', 1, 4, [0, 0, 0, 0]], ['', 1, 7, [0, 0, 0, 0]], ['', 1, 10, [0, 0, 0, 0]], ['', 1, 2, [0, 0, 0, 0]],
  ['m', 13, 3, [0, 0, 0, 0]], ['m', 13, 7, [0, 0, 0, 0]], ['m', 13, 10, [0, 0, 0, 0]], ['m', 13, 2, [0, 0, 0, 0]],
  ['7M', 1, 0, [1, 0, 0, 0]], ['7', 1, 0, [2, 0, 0, 0]], ['m7', 13, 0, [2, 0, 0, 0]],
  ['m7(b5)', 49, 0, [2, 0, 0, 0]], ['dim7', 49, 0, [3, 0, 0, 0]],
  ['7M(9)', 1, 0, [1, 1, 0, 0]], ['7(9)', 1, 0, [2, 1, 0, 0]], ['m7(9)', 13, 0, [2, 1, 0, 0]],
  ['sus4', 25, 0, [0, 0, 0, 0]], ['sus2', 37, 0, [0, 0, 0, 0]], ['7sus4', 25, 0, [2, 0, 0, 0]],
];

const SUSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Quanto custa trocar de acorde: mais alto, menos trocas. O valor é o do lv-chordia. */
const TROCA = 30;

interface Estado { tipo: number; raiz: number }
const ESTADOS: Estado[] = [{ tipo: -1, raiz: 0 }, ...TIPOS.flatMap((_, tipo) => Array.from({ length: 12 }, (__, raiz) => ({ tipo, raiz })))];

/** O caminho mais provável de acordes (Viterbi). `chances` sai do modelo: quadros × SAIDAS. */
function caminho(chances: Float32Array, linhas: number): Int16Array {
  const log = new Float64Array(SAIDAS);
  let antes = new Float64Array(ESTADOS.length).fill(-Infinity);
  antes[0] = 0;
  let agora = new Float64Array(ESTADOS.length);
  const veio = new Int16Array(linhas * ESTADOS.length);
  for (let q = 0; q < linhas; q += 1) {
    for (let i = 0; i < SAIDAS; i += 1) log[i] = Math.log(Math.max(1e-12, chances[q * SAIDAS + i]!));
    let melhor = 0;
    for (let e = 1; e < antes.length; e += 1) if (antes[e]! > antes[melhor]!) melhor = e;
    const trocando = antes[melhor]! - TROCA;
    ESTADOS.forEach(({ tipo, raiz }, e) => {
      const fica = antes[e]! > trocando || q === 0;
      veio[q * ESTADOS.length + e] = fica ? e : melhor;
      let v = fica ? antes[e]! : trocando;
      if (tipo < 0) v += log[0]! + log[BAIXO]!;
      else {
        const [, triade, baixo, extras] = TIPOS[tipo]!;
        v += log[triade + raiz]! + log[BAIXO + 1 + ((raiz + baixo) % 12)]!;
        for (let x = 0; x < 4; x += 1) v += log[EXTRAS[x]! + extras[x]!]!;
      }
      agora[e] = v;
    });
    [antes, agora] = [agora, antes];
  }
  const saida = new Int16Array(linhas);
  let e = 0;
  for (let i = 1; i < antes.length; i += 1) if (antes[i]! > antes[e]!) e = i;
  for (let q = linhas - 1; q >= 0; q -= 1) { saida[q] = e; e = veio[q * ESTADOS.length + e]!; }
  return saida;
}

export type TrechoCru = Estado & { em: number; ate: number };

export function acharAcordes(chances: Float32Array, linhas: number): TrechoCru[] {
  const estados = caminho(chances, linhas);
  const saida: TrechoCru[] = [];
  const seg = (q: number) => (q * SALTO) / HERTZ;
  for (let q = 0, ini = 0; q < linhas; q += 1) {
    if (q + 1 < linhas && estados[q + 1] === estados[q]) continue;
    saida.push({ em: seg(ini), ate: seg(q + 1), ...ESTADOS[estados[q]!]! });
    ini = q + 1;
  }
  return saida;
}

export const ehMenor = (tipo: number) => tipo >= 0 && TIPOS[tipo]![0].startsWith('m');

export interface TomAchado { nome: string; raiz: number; menor: boolean }

/** Tom pelos acordes, pesados pelo tempo que soam. O acorde mais tocado e o último decidem entre tons parecidos. */
export function acharTom(trechos: TrechoCru[]): TomAchado | null {
  const acordes = trechos.filter((t) => t.tipo >= 0);
  const total = acordes.reduce((s, t) => s + t.ate - t.em, 0);
  if (total === 0) return null;
  const MAIOR: Record<number, [number, number]> = { 0: [1.4, -1], 2: [0, 1], 4: [0, 1], 5: [1.2, 0], 7: [1.3, 0], 9: [0, 1.1], 10: [0.1, -1], 11: [-0.5, 0] };
  const MENOR: Record<number, [number, number]> = { 0: [0, 1.4], 2: [-1, 0], 3: [1, -1], 5: [0.2, 1.1], 7: [1.2, 1], 8: [1, -1], 10: [1, -0.5] };
  const ultimo = acordes.at(-1)!;
  const notas = [false, true].flatMap((menor) => Array.from({ length: 12 }, (_, raiz) => {
    const tabela = menor ? MENOR : MAIOR;
    let nota = acordes.reduce((s, t) => s + (t.ate - t.em) * (tabela[(t.raiz - raiz + 12) % 12]?.[ehMenor(t.tipo) ? 1 : 0] ?? -1), 0) / total;
    for (const t of [acordes[0]!, ultimo]) if (t.raiz === raiz && ehMenor(t.tipo) === menor) nota += 0.15;
    // Louvor em tom menor existe, mas é bem mais raro que o relativo maior.
    return { raiz, menor, nota: nota + (menor ? -0.1 : 0) };
  })).sort((a, b) => b.nota - a.nota);
  const { raiz, menor } = notas[0]!;
  return { raiz, menor, nome: `${nomes(raiz, menor)[raiz]!}${menor ? 'm' : ''}` };
}

/** Fá, Si♭, Mi♭, Lá♭, Ré♭ e os menores vizinhos se escrevem com bemol. */
function nomes(raiz: number, menor: boolean): string[] {
  return [5, 10, 3, 8, 1].includes(menor ? (raiz + 3) % 12 : raiz) ? BEMOIS : SUSTENIDOS;
}

export function nomeDoAcorde(t: Estado, tom: Pick<TomAchado, 'raiz' | 'menor'> | null): string | null {
  if (t.tipo < 0) return null;
  const n = tom ? nomes(tom.raiz, tom.menor) : SUSTENIDOS;
  const [sufixo, , baixo] = TIPOS[t.tipo]!;
  return `${n[t.raiz]!}${sufixo}${baixo ? `/${n[(t.raiz + baixo) % 12]!}` : ''}`;
}
