import { FAIXAS, HERTZ, SALTO, type Matriz } from './cqt.js';
import { linhaDeCima, type Nota } from './notas.js';

export interface Compasso {
  em: number;
  ate: number;
  /** Os acordes na ordem, com o tempo do compasso em que entram (0 = primeiro). */
  acordes: { nome: string; tempo: number }[];
}

export type Instrumento = 'voz' | 'bateria' | 'baixo' | 'outros';
export const INSTRUMENTOS: readonly Instrumento[] = ['voz', 'bateria', 'baixo', 'outros'];

export interface Parte {
  nome: string;
  /** Partes que soam iguais têm o mesmo grupo. */
  grupo: number;
  em: number;
  ate: number;
  /** Primeiro compasso e quantos são. */
  compasso: number;
  compassos: number;
  /** Quanto cada instrumento toca, de 0 a 1, comparado com ele mesmo na música. Só com os instrumentos separados. */
  tocam: Record<Instrumento, number> | null;
}

export interface Solo { em: number; ate: number; notas: Nota[] }

/** O retrato de cada compasso: as 12 notas (graves pesam mais, para o baixo contar) e a força em 6 regiões. */
function porCompasso(r: Matriz, compassos: Compasso[]): Float64Array[] {
  const cru = compassos.map(({ em, ate }) => {
    const v = new Float64Array(18);
    const de = Math.max(0, Math.round((em * HERTZ) / SALTO));
    const fim = Math.min(r.linhas, Math.max(de + 1, Math.round((ate * HERTZ) / SALTO)));
    for (let q = de; q < fim; q += 1) {
      for (let f = 0; f < FAIXAS; f += 1) {
        const x = r.dados[q * FAIXAS + f]!;
        // A faixa do meio de cada semitom; o Fá#0 é a primeira.
        v[(6 + Math.round(f / 3)) % 12]! += (x * (f < 108 ? 1.5 : 1)) / (fim - de);
        v[12 + Math.min(5, Math.floor(f / 48))]! += (x * x) / (fim - de);
      }
    }
    return v;
  });
  const forte = Array.from({ length: 6 }, (_, i) => Math.max(1e-9, ...cru.map((v) => v[12 + i]!)));
  return cru.map((v) => {
    const notas = Math.hypot(...v.subarray(0, 12)) || 1;
    return Float64Array.from(v, (x, i) => (i < 12 ? x / notas : 0.45 * Math.max(0, 1 + Math.log10(Math.max(1e-3, x / forte[i - 12]!)) / 3)));
  });
}

/** Na entrada de cada compasso, quanto muda a força dos graves aos agudos: média dos 4 de antes contra os 4 de depois. */
function mudancaDeSom(v: Float64Array[]): number[] {
  const L = 4;
  const bruto = v.map((_, i) => {
    if (i < 2 || i > v.length - 2) return 0;
    const [antes, depois] = [v.slice(Math.max(0, i - L), i), v.slice(i, i + L)];
    let muda = 0; let balanco = 0;
    for (let k = 12; k < 18; k += 1) {
      const m = (t: Float64Array[]) => t.reduce((s, x) => s + x[k]!, 0) / t.length;
      const [a, d] = [m(antes), m(depois)];
      muda += Math.abs(a - d);
      balanco += [...antes.map((x) => Math.abs(x[k]! - a)), ...depois.map((x) => Math.abs(x[k]! - d))].reduce((s, x) => s + x, 0) / (antes.length + depois.length);
    }
    return Math.max(0, muda - balanco);
  });
  // Só o ponto mais alto da vizinhança conta, senão uma mudança só vira corte em três compassos seguidos.
  const maior = Math.max(0.3, ...bruto);
  return bruto.map((x, i) => (x === Math.max(...bruto.slice(Math.max(0, i - 3), i + 4)) ? x / maior : 0));
}

/**
 * Na entrada de cada compasso, quanto muda o jeito de os acordes se repetirem. Uma sequência que dá voltas de 4 e passa a
 * dar voltas de 8 mudou de parte; trocar de acorde no meio da volta, não.
 */
function mudancaDeVolta(caras: string[]): number[] {
  const n = caras.length;
  const voltas = Array.from({ length: Math.max(0, n - 3) }, (_, i) => {
    const s = new Set<number>();
    for (let b = 0; b + 4 <= n; b += 1) {
      if (b === i || mesmosAcordes(caras, i, b, 4) < 0.75) continue;
      // Perto, tanto faz se a volta é para trás ou para a frente; longe, é outra passagem da mesma parte.
      s.add(Math.abs(b - i) <= 8 ? Math.abs(b - i) : b - i);
    }
    return s;
  });
  return caras.map((_, i) => {
    const [antes, depois] = [voltas[i - 4], voltas[i]];
    if (!antes || !depois || antes.size + depois.size === 0) return 0;
    const iguais = [...antes].filter((x) => depois.has(x)).length;
    return 1 - iguais / (antes.size + depois.size - iguais);
  });
}

/** Quanto a música muda na entrada de cada compasso: o som, a volta dos acordes e quem está tocando. */
function mudancas(v: Float64Array[], caras: string[], toca: boolean[][] | null): number[] {
  const som = mudancaDeSom(v);
  const roda = mudancaDeVolta(caras);
  return som.map((x, i) => {
    // Um instrumento que entra ou para e fica assim: a parte mudou.
    const trocou = toca && i > 0 ? toca.reduce((s, t, k) => {
      const antes = t.slice(Math.max(0, i - 2), i);
      const depois = t.slice(i, i + 2);
      const vira = antes.every((y) => y !== t[i]) && depois.every((y) => y === t[i]);
      return s + (vira ? (k === 0 ? 1 : 0.5) : 0);
    }, 0) : 0;
    return 0.6 * x + 0.5 * roda[i]! + trocou;
  });
}

/** Louvor costuma andar de 4 em 4 ou de 8 em 8 compassos; parte quebrada precisa de mudança bem clara. */
const custoDoTamanho = (n: number) => (n > 16 ? 0.9 + (n - 16) * 0.05 : n === 8 ? 0.25 : n % 4 === 0 ? 0.35 + n / 80 : n % 2 === 0 ? 0.7 : 1);

/** De 0 a 1: quantos compassos têm os mesmos acordes, pelo nome sem os enfeites ("Em7" e "Em" são o mesmo). */
const simples = (nome: string) => /^([A-G][#b]?)(m(?!aj))?/.exec(nome)![0];
const cara = (c: Compasso) => c.acordes.map((a) => simples(a.nome)).join(' ');
function mesmosAcordes(caras: string[], a: number, b: number, n: number): number {
  let iguais = 0;
  for (let i = 0; i < n; i += 1) if (caras[a + i] === caras[b + i]) iguais += 1;
  return iguais / n;
}

/** Um pedaço que volta inteiro em outro lugar da música tem cara de parte. */
function volta(caras: string[], de: number, n: number): boolean {
  if (n % 4 !== 0 || new Set(caras.slice(de, de + n)).size < 2) return false;
  for (let b = 0; b + n <= caras.length; b += 1) if (Math.abs(b - de) >= n && mesmosAcordes(caras, de, b, n) >= 0.85) return true;
  return false;
}

function cortes(muda: number[], caras: string[]): number[] {
  const n = muda.length;
  const nota = new Float64Array(n + 1).fill(-Infinity);
  const veio = new Int32Array(n + 1);
  nota[0] = 0;
  for (let i = 1; i <= n; i += 1) {
    for (let t = 1; t <= Math.min(24, i); t += 1) {
      const v = nota[i - t]! + (i < n ? muda[i]! : 0) - custoDoTamanho(t) + (volta(caras, i - t, t) ? 0.012 * t : 0);
      if (v > nota[i]!) { nota[i] = v; veio[i] = i - t; }
    }
  }
  const saida: number[] = [];
  for (let i = n; i > 0; i = veio[i]!) saida.push(veio[i]!);
  return saida.reverse();
}

const rms = (som: Float32Array, hertz: number, em: number, ate: number) => {
  const de = Math.max(0, Math.round(em * hertz));
  const fim = Math.min(som.length, Math.round(ate * hertz));
  let s = 0;
  for (let i = de; i < fim; i += 1) s += som[i]! ** 2;
  return Math.sqrt(s / Math.max(1, fim - de));
};

/** Força de cada instrumento em cada compasso, de 0 a 1. O vazamento que sobra da separação conta como silêncio. */
export function forcaPorCompasso(separados: Record<Instrumento, Float32Array>, hertz: number, compassos: Compasso[]): Record<Instrumento, number[]> {
  const cru = INSTRUMENTOS.map((k) => compassos.map((c) => rms(separados[k], hertz, c.em, c.ate)));
  const geral = Math.max(1e-9, ...cru.flat());
  return Object.fromEntries(INSTRUMENTOS.map((k, i) => {
    const ordem = [...cru[i]!].sort((a, b) => a - b);
    const forte = ordem[Math.floor(ordem.length * 0.9)] ?? 0;
    return [k, cru[i]!.map((x) => (forte < geral * 0.03 ? 0 : Math.min(1, x / forte)))];
  })) as Record<Instrumento, number[]>;
}
const TOCANDO = 0.25;

export function acharPartes(r: Matriz, compassos: Compasso[], forca: Record<Instrumento, number[]> | null): Parte[] {
  if (compassos.length === 0) return [];
  const v = porCompasso(r, compassos);
  const toca = forca && INSTRUMENTOS.map((k) => forca[k].map((x) => x > TOCANDO));
  const caras = compassos.map(cara);
  const inicios = cortes(mudancas(v, caras, toca), caras);
  const grupos: { de: number; n: number }[] = [];
  const media = (de: number, n: number, f: (i: number) => number) => { let s = 0; for (let i = 0; i < n; i += 1) s += f(de + i); return s / n; };
  const partes = inicios.map((de, i): ParteMedida => {
    const n = (inicios[i + 1] ?? compassos.length) - de;
    const voz = forca ? media(de, n, (c) => (forca.voz[c]! > TOCANDO ? 1 : 0)) : 1;
    let grupo = grupos.findIndex((g) => {
      const menor = Math.min(g.n, n);
      if (menor < Math.max(g.n, n) / 2) return false;
      const outraVoz = forca ? media(g.de, g.n, (c) => (forca.voz[c]! > TOCANDO ? 1 : 0)) : 1;
      return mesmosAcordes(caras, g.de, de, menor) >= 0.7 && Math.abs(voz - outraVoz) < 0.5;
    });
    if (grupo < 0) grupo = grupos.push({ de, n }) - 1;
    const tocam = forca && (Object.fromEntries(INSTRUMENTOS.map((k) => [k, media(de, n, (c) => forca[k][c]!)])) as Record<Instrumento, number>);
    return {
      nome: '', grupo, em: compassos[de]!.em, ate: compassos[de + n - 1]!.ate, compasso: de, compassos: n, tocam, voz,
      cheia: media(de, n, (c) => v[c]!.subarray(12).reduce((a, b) => a + b, 0)),
    };
  });
  const juntas = juntar(partes);
  separarPelaBateria(juntas);
  dar(juntas, forca !== null);
  return juntas.map(({ voz: _voz, cheia: _cheia, ...p }) => p);
}

type ParteMedida = Parte & { voz: number; cheia: number };

/** A mesma volta tocada de novo, pelos mesmos instrumentos, é a mesma parte mais comprida: verso de 8 e mais 8 é verso de 16. */
function juntar(partes: ParteMedida[]): ParteMedida[] {
  const saida: ParteMedida[] = [];
  for (const p of partes) {
    const a = saida.at(-1);
    const mesmos = a && (!a.tocam || !p.tocam || INSTRUMENTOS.every((k) => Math.abs(a.tocam![k] - p.tocam![k]) < 0.4));
    if (!a || a.grupo !== p.grupo || !mesmos || a.compassos + p.compassos > 16) { saida.push(p); continue; }
    const n = a.compassos + p.compassos;
    const media = (x: number, y: number) => (x * a.compassos + y * p.compassos) / n;
    saida[saida.length - 1] = {
      ...a, ate: p.ate, compassos: n, voz: media(a.voz, p.voz), cheia: media(a.cheia, p.cheia),
      tocam: a.tocam && p.tocam && (Object.fromEntries(INSTRUMENTOS.map((k) => [k, media(a.tocam![k], p.tocam![k])])) as Record<Instrumento, number>),
    };
  }
  return saida;
}

/**
 * Muita música roda os mesmos quatro acordes do começo ao fim, e o que faz o refrão é a banda entrar. Só vale quando
 * os acordes não separaram nada.
 */
function separarPelaBateria(partes: ParteMedida[]): void {
  const cantadas = partes.filter((p) => p.voz >= 0.4 && p.tocam);
  if (cantadas.length < 2 || cantadas.some((p) => p.grupo !== cantadas[0]!.grupo)) return;
  const bate = cantadas.map((p) => p.tocam!.bateria);
  if (Math.max(...bate) - Math.min(...bate) < 0.5) return;
  const meio = (Math.max(...bate) + Math.min(...bate)) / 2;
  const novo = Math.max(...partes.map((p) => p.grupo)) + 1;
  cantadas.forEach((p, i) => { if (bate[i]! > meio) p.grupo = novo; });
}

/** Nome de cada parte. É palpite: refrão é o que mais volta e soa mais cheio; sem a voz separada, só dá para dizer A, B, C. */
function dar(partes: ParteMedida[], comVoz: boolean): void {
  if (!comVoz) {
    const letras = [...new Set(partes.map((p) => p.grupo))];
    for (const p of partes) p.nome = `Parte ${String.fromCharCode(65 + (letras.indexOf(p.grupo) % 26))}`;
    return;
  }
  const cantadas = partes.filter((p) => p.voz >= 0.4);
  const grupos = [...new Set(cantadas.map((p) => p.grupo))].map((g) => {
    const dele = cantadas.filter((p) => p.grupo === g);
    return { g, vezes: dele.length, cheia: dele.reduce((s, p) => s + p.cheia, 0) / dele.length, primeira: partes.indexOf(dele[0]!) };
  });
  const maisCheia = Math.max(1e-9, ...grupos.map((g) => g.cheia));
  const refrao = grupos.length > 1
    ? [...grupos].sort((a, b) => (b.vezes + 2 * (b.cheia / maisCheia)) - (a.vezes + 2 * (a.cheia / maisCheia)) || b.primeira - a.primeira)[0]!.g : -1;
  const primeiroRefrao = partes.findIndex((p) => p.grupo === refrao);
  const versos: number[] = [];
  partes.forEach((p, i) => {
    if (p.voz < 0.4) { p.nome = i === 0 ? 'Introdução' : i === partes.length - 1 ? 'Final' : 'Instrumental'; return; }
    if (p.grupo === refrao) { p.nome = 'Refrão'; return; }
    const g = grupos.find((x) => x.g === p.grupo)!;
    if (refrao >= 0 && g.primeira > primeiroRefrao && g.vezes <= 2 && partes.slice(0, i).filter((x) => x.grupo === refrao).length >= 1 && versos.length > 0 && !versos.includes(p.grupo)) { p.nome = 'Ponte'; return; }
    if (!versos.includes(p.grupo)) versos.push(p.grupo);
    p.nome = versos.length > 1 && versos.indexOf(p.grupo) > 0 ? `Verso ${versos.indexOf(p.grupo) + 1}` : 'Verso';
  });
}

/**
 * Quantas vezes a melodia anda no compasso. Só conta a nota acima de onde o acompanhamento costuma ficar enquanto alguém
 * canta: batida de violão também muda a nota de cima.
 */
function andaPorCompasso(linha: Nota[], todas: Nota[], c: Compasso, teto: number): number {
  // Sem ninguém cantando na música inteira não há teto: aí vale só a nota que não veio com um acorde.
  const dele = linha.filter((n) => n.em >= c.em - 0.05 && n.em < c.ate - 0.05
    && (teto ? n.nota > teto : todas.filter((o) => Math.abs(o.em - n.em) < 0.04).length <= 2));
  return dele.filter((n, i) => i > 0 && n.nota !== dele[i - 1]!.nota).length;
}
/** Menos que isso é acompanhamento. */
const ANDA = 3;

/** A altura abaixo da qual ficam 9 de cada 10 notas do acompanhamento, medida enquanto a voz canta. */
function tetoDoAcompanhamento(notas: Nota[], compassos: Compasso[], voz: number[]): number {
  const cantando = compassos.filter((_, i) => voz[i]! > TOCANDO);
  const alturas = notas.filter((n) => cantando.some((c) => n.em >= c.em && n.em < c.ate)).map((n) => n.nota).sort((a, b) => a - b);
  return alturas.length < 20 ? 0 : alturas[Math.floor(alturas.length * 0.9)]!;
}

/** Um solo desce um pouco abaixo do teto do acompanhamento sem deixar de ser solo. */
const FOLGA = 5;

/**
 * O brilho de uma nota aguda às vezes é lido como outra, uma oitava acima. Só descarta quando a de baixo já está acima do
 * acompanhamento: senão ela pode ser do acorde, e a de cima, do solo.
 */
const ehHarmonico = (n: Nota, todas: Nota[], teto: number) => teto > 0
  && todas.some((o) => o.nota > teto && [12, 19, 24].includes(n.nota - o.nota) && Math.abs(o.em - n.em) < 0.04);

/**
 * Solos: trechos sem voz em que os outros instrumentos fazem uma melodia que anda. `notas` são as do instrumento
 * separado "outros", que junta guitarra e teclado: não dá para dizer qual dos dois é.
 */
export function acharSolos(notas: Nota[], compassos: Compasso[], voz: number[]): Solo[] {
  const teto = tetoDoAcompanhamento(notas, compassos, voz);
  const linha = linhaDeCima(notas.filter((n) => n.nota >= 55 && !ehHarmonico(n, notas, teto)));
  const e = compassos.map((c, i) => voz[i]! <= TOCANDO && andaPorCompasso(linha, notas, c, teto) >= ANDA);
  // Um compasso de respiro no meio não termina o solo.
  for (let i = 1; i + 1 < e.length; i += 1) if (!e[i] && e[i - 1] && e[i + 1] && voz[i]! <= TOCANDO) e[i] = true;
  const solos: Solo[] = [];
  for (let i = 0; i < e.length; i += 1) {
    if (!e[i]) continue;
    let j = i;
    while (e[j + 1]) j += 1;
    if (j > i) {
      const [em, ate] = [compassos[i]!.em, compassos[j]!.ate];
      // Com o teto, as cordas do acompanhamento que sobram nos respiros ficam de fora.
      const dentro = linha.filter((n) => n.em >= em - 0.05 && n.em < ate - 0.05);
      solos.push({ em, ate, notas: dentro.filter((n) => n.nota > teto - FOLGA) });
    }
    i = j;
  }
  return solos;
}
