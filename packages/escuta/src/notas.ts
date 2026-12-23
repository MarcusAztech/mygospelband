/*
 * Notas de um instrumento, com o modelo Basic Pitch do Spotify (Apache 2.0). A leitura da saída segue
 * `basic_pitch/note_creation.py`.
 */
export interface Nota {
  /** Número MIDI, na altura que soou. */
  nota: number;
  /** Segundos desde o começo da gravação. */
  em: number;
  dura: number;
  /** De 0 a 1. */
  certeza: number;
}

export const JANELA = 43_844;
export const QUADROS = 172;
export const TECLAS = 88;
const LA_0 = 21;
const SALTO_NOTA = 256;
const SOBRA = 30;
/** Um número inteiro de quadros: a conta do original erra 8 ms por janela e corrige depois. */
export const PASSO = (QUADROS - SOBRA) * SALTO_NOTA;

/** Janela `i` do som, que começa meia sobra antes. Nula quando acabou. */
export function janela(som: Float32Array, i: number): Float32Array | null {
  const ini = i * PASSO - (SOBRA / 2) * SALTO_NOTA;
  if (ini >= som.length) return null;
  const saida = new Float32Array(JANELA);
  for (let j = Math.max(0, -ini); j < JANELA && ini + j < som.length; j += 1) saida[j] = som[ini + j]!;
  return saida;
}

/** Junta as saídas das janelas numa só: quadros × 88. */
export function emendar(partes: Float32Array[]): Float32Array {
  const util = QUADROS - SOBRA;
  const saida = new Float32Array(partes.length * util * TECLAS);
  partes.forEach((p, i) => saida.set(p.subarray((SOBRA / 2) * TECLAS, (QUADROS - SOBRA / 2) * TECLAS), i * util * TECLAS));
  return saida;
}

const segundos = (q: number) => (q * SALTO_NOTA) / 22_050;

export function lerNotas(soando: Float32Array, comecando: Float32Array, { de, ate, comeco = 0.5, forca = 0.3, minimo = 6 }: {
  /** Só notas MIDI nesta faixa. */
  de: number; ate: number; comeco?: number; forca?: number; minimo?: number;
}): Nota[] {
  const linhas = soando.length / TECLAS;
  const cabe = (k: number) => k + LA_0 >= de && k + LA_0 <= ate;
  const resta = Float32Array.from(soando, (v, i) => (cabe(i % TECLAS) ? v : 0));
  // Nota que cresce de repente também começa ali, mesmo sem o modelo avisar.
  const inicio = Float32Array.from(comecando, (v, i) => (cabe(i % TECLAS) ? v : 0));
  const sobe = new Float32Array(inicio.length);
  let maiorInicio = 0;
  let maiorSobe = 0;
  for (let i = 0; i < inicio.length; i += 1) {
    if (i >= 2 * TECLAS) sobe[i] = Math.max(0, Math.min(resta[i]! - resta[i - TECLAS]!, resta[i]! - resta[i - 2 * TECLAS]!));
    maiorInicio = Math.max(maiorInicio, inicio[i]!);
    maiorSobe = Math.max(maiorSobe, sobe[i]!);
  }
  for (let i = 0; i < inicio.length; i += 1) inicio[i] = Math.max(inicio[i]!, maiorSobe ? (sobe[i]! * maiorInicio) / maiorSobe : 0);

  const notas: Nota[] = [];
  const TOLERA = 11;
  const apagar = (q: number, k: number) => {
    resta[q * TECLAS + k] = 0;
    if (k > 0) resta[q * TECLAS + k - 1] = 0;
    if (k < TECLAS - 1) resta[q * TECLAS + k + 1] = 0;
  };
  for (let q = linhas - 2; q >= 1; q -= 1) {
    for (let k = TECLAS - 1; k >= 0; k -= 1) {
      const v = inicio[q * TECLAS + k]!;
      if (v < comeco || v <= inicio[(q - 1) * TECLAS + k]! || v <= inicio[(q + 1) * TECLAS + k]!) continue;
      let i = q + 1;
      let fraco = 0;
      while (i < linhas - 1 && fraco < TOLERA) { fraco = resta[i * TECLAS + k]! < forca ? fraco + 1 : 0; i += 1; }
      i -= fraco;
      if (i - q <= minimo) continue;
      let soma = 0;
      for (let j = q; j < i; j += 1) { soma += soando[j * TECLAS + k]!; apagar(j, k); }
      notas.push({ nota: k + LA_0, em: segundos(q), dura: segundos(i - q), certeza: Math.min(1, soma / (i - q)) });
    }
  }
  return notas.sort((a, b) => a.em - b.em || b.nota - a.nota);
}

/** Uma nota por vez: a linha que se destaca. Notas agudas e fortes ganham do acompanhamento que soa junto. */
export function linhaDeCima(notas: Nota[], minimo = 0.06): Nota[] {
  const valor = (n: Nota) => n.certeza + (n.nota - 60) / 40;
  const linha: Nota[] = [];
  for (const n of notas) {
    const ultima = linha.at(-1);
    if (!ultima || n.em >= ultima.em + ultima.dura - 0.03) { linha.push({ ...n }); continue; }
    // Quase juntas é um acorde: fica a que se destaca.
    if (n.em - ultima.em < 0.05) { if (valor(n) > valor(ultima)) linha[linha.length - 1] = { ...n }; continue; }
    if (valor(n) >= valor(ultima) - 0.2) { ultima.dura = n.em - ultima.em; linha.push({ ...n }); }
  }
  return linha.filter((n) => n.dura >= minimo);
}

/** Uma nota por vez no grave: a mais forte. */
export function linhaDoBaixo(notas: Nota[]): Nota[] {
  const linha: Nota[] = [];
  for (const n of notas) {
    const ultima = linha.at(-1);
    if (!ultima || n.em >= ultima.em + ultima.dura - 0.03) { linha.push({ ...n }); continue; }
    if (n.em - ultima.em < 0.05) { if (n.certeza > ultima.certeza + 0.1) linha[linha.length - 1] = { ...n }; continue; }
    // O harmônico uma oitava acima soa junto com a nota: não é outra nota.
    if ((n.nota - ultima.nota) % 12 === 0) continue;
    if (n.certeza >= ultima.certeza * 0.8) { ultima.dura = n.em - ultima.em; linha.push({ ...n }); }
  }
  return linha.filter((n) => n.dura >= 0.06);
}
