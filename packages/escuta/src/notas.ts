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

/** Se a corda foi tocada de novo em `em`: aí o estalo, que é agudo, cresce. */
function tocouDeNovo(som: Float32Array, em: number): boolean {
  const estalo = (de: number) => {
    const ini = Math.max(1, Math.round(de * 22_050));
    let s = 0;
    for (let i = ini; i < Math.min(som.length, ini + 660); i += 1) s += (som[i]! - som[i - 1]!) ** 2;
    return Math.sqrt(s);
  };
  const antes = Math.min(...Array.from({ length: 11 }, (_, i) => estalo(em - 0.09 + i / 100)));
  return Math.max(...Array.from({ length: 9 }, (_, i) => estalo(em + i / 100))) > 1.25 * antes;
}

/** Uma nota por vez no grave: a mais forte. Com o `som`, a que só continua soando não vira outra. */
export function linhaDoBaixo(notas: Nota[], som?: Float32Array): Nota[] {
  const linha = umaPorVezNoGrave(notas);
  if (!som) return linha;
  return linha.reduce<Nota[]>((junto, n) => {
    const ultima = junto.at(-1);
    if (ultima && ultima.nota === n.nota && n.em - ultima.em - ultima.dura < 0.1 && !tocouDeNovo(som, n.em)) junto[junto.length - 1] = { ...ultima, dura: n.em + n.dura - ultima.em };
    else junto.push(n);
    return junto;
  }, []);
}

function umaPorVezNoGrave(notas: Nota[]): Nota[] {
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

const PEDACO = 220;

/** Força da voz a cada 10 ms, medida em volta. */
function forcaDaVoz(som: Float32Array): Float32Array {
  const saida = new Float32Array(Math.ceil(som.length / PEDACO));
  for (let i = 0; i < saida.length; i += 1) {
    let s = 0;
    const [de, ate] = [Math.max(0, i * PEDACO - PEDACO / 2), Math.min(som.length, i * PEDACO + (3 * PEDACO) / 2)];
    for (let j = de; j < ate; j += 1) s += som[j]! ** 2;
    saida[i] = Math.sqrt(s / Math.max(1, ate - de));
  }
  return saida;
}

/**
 * A melodia cantada, uma nota por vez. O modelo acerta a altura da voz, mas corta a nota longa em pedaços por causa
 * do vibrato. Aqui os pedaços voltam a ser uma nota, a não ser que a voz tenha parado entre eles: aí é outra sílaba.
 */
export function linhaDaVoz(notas: Nota[], som: Float32Array): Nota[] {
  const forca = forcaDaVoz(som);
  const quadro = (s: number) => Math.min(forca.length - 1, Math.max(0, Math.round((s * 22_050) / PEDACO)));
  const maior = (de: number, ate: number) => forca.subarray(quadro(de), quadro(ate) + 1).reduce((a, b) => Math.max(a, b), 0);
  const menor = (de: number, ate: number) => forca.subarray(quadro(de), quadro(ate) + 1).reduce((a, b) => Math.min(a, b), Infinity);
  const alta = [...forca].sort((a, b) => a - b)[Math.floor(forca.length * 0.8)] ?? 0;
  const piso = alta * 0.12;

  const fim = (n: Nota) => n.em + n.dura;
  const parou = (a: Nota, b: Nota) => {
    const volta = Math.min(maior(a.em, fim(a)), maior(b.em, fim(b)));
    return menor(fim(a) - 0.06, b.em + 0.06) < volta * 0.35;
  };
  const emendada = (a: Nota, b: Nota): Nota => ({ ...a, dura: fim(b) - a.em, certeza: (a.certeza * a.dura + b.certeza * b.dura) / (a.dura + b.dura) });
  const juntar = (linha: Nota[]) => linha.reduce<Nota[]>((junto, n) => {
    const ultima = junto.at(-1);
    if (ultima && ultima.nota === n.nota && n.em - fim(ultima) < 0.1 && !parou(ultima, n)) junto[junto.length - 1] = emendada(ultima, n);
    else junto.push(n);
    return junto;
  }, []);

  // O que soa quando a voz calou é eco ou sobra de outro instrumento. O fim da nota é onde a voz some.
  const cantadas = linhaDeCima(notas).flatMap((n) => {
    if (maior(n.em, fim(n)) < piso) return [];
    let ate = quadro(fim(n));
    while (ate > quadro(n.em) && forca[ate]! < piso) ate -= 1;
    return [{ ...n, dura: Math.min(n.dura, Math.max(0, (ate * PEDACO) / 22_050 - n.em)) }];
  });
  const inteiras = juntar(cantadas);
  // Escorregada curta para o semitom ao lado, sem a voz parar, é da nota que ela encosta.
  for (let i = 0; i < inteiras.length; i += 1) {
    const n = inteiras[i]!;
    if (n.dura >= 0.14) continue;
    const antes = inteiras[i - 1];
    const depois = inteiras[i + 1];
    if (antes && Math.abs(antes.nota - n.nota) === 1 && n.em - fim(antes) < 0.05 && !parou(antes, n)) antes.dura = fim(n) - antes.em;
    else if (depois && Math.abs(depois.nota - n.nota) === 1 && depois.em - fim(n) < 0.05 && !parou(n, depois)) { depois.dura = fim(depois) - n.em; depois.em = n.em; }
    else continue;
    inteiras.splice(i, 1);
    i -= 1;
  }
  return juntar(inteiras).filter((n) => n.dura >= 0.08);
}
