import { acharAcordes, acharTom, ehMenor, entradaDoModelo, FAIXAS_DO_MODELO, nomeDoAcorde, SAIDAS, type TrechoDeAcorde } from './acordes.js';
import { acharBateria, type Toque } from './bateria.js';
import { HERTZ, retrato, type Matriz } from './cqt.js';
import { emendar, janela, JANELA, lerNotas, linhaDaVoz, linhaDoBaixo, QUADROS, TECLAS, type Nota } from './notas.js';
import { acharPartes, acharSolos, forcaPorCompasso, type Compasso, type Instrumento, type Parte, type Solo } from './partes.js';
import { acharBpm, acharCompasso, acharTempos, ataques } from './tempo.js';

/** Quem roda os modelos. Fica de fora para o cálculo não depender de onde ele roda. */
export interface Modelos {
  acordes: (retrato: Float32Array, dimensoes: number[]) => Promise<Float32Array>;
  /** Devolve quanto cada tecla soa e quanto está começando. */
  notas: (som: Float32Array, dimensoes: number[]) => Promise<{ soando: Float32Array; comecando: Float32Array }>;
}

/** `desloca`: quantos tempos depois do que o app achou vem o primeiro do compasso. */
export interface Pedido { bpm: number | null; compasso: number | null; desloca?: number }

export interface Analise {
  tom: string | null;
  bpm: number;
  /** Tempos em cada compasso. */
  tempos: number;
  /** Quantos tempos a pessoa empurrou o primeiro do compasso. Falta quando ela não mexeu. */
  desloca?: number;
  duracao: number;
  acordes: TrechoDeAcorde[];
  compassos: Compasso[];
  partes: Parte[];
  /** Nulo enquanto os instrumentos não foram separados: sem isso não dá para saber quem está tocando. */
  solos: Solo[] | null;
  baixo: Nota[] | null;
  /** A melodia cantada, uma nota por vez. */
  voz: Nota[] | null;
  /** Falta nas escutas guardadas antes de o app ouvir a bateria. */
  bateria?: Toque[] | null;
}

type Andou = (feito: number) => void;

export async function notasDe(som: Float32Array, modelos: Pick<Modelos, 'notas'>, andou: Andou): Promise<{ soando: Float32Array; comecando: Float32Array }> {
  const soando: Float32Array[] = [];
  const comecando: Float32Array[] = [];
  for (let i = 0; ; i += 1) {
    const j = janela(som, i);
    if (!j) break;
    const r = await modelos.notas(j, [1, JANELA, 1]);
    if (r.soando.length !== QUADROS * TECLAS) throw new Error('O modelo de notas respondeu num tamanho inesperado.');
    soando.push(r.soando);
    comecando.push(r.comecando);
    andou(Math.min(1, ((i + 1) * JANELA) / som.length));
  }
  return { soando: emendar(soando), comecando: emendar(comecando) };
}

/** Põe cada acorde no tempo mais perto e corta em compassos. Acorde que não chega ao tempo seguinte some. */
function emCompassos(acordes: TrechoDeAcorde[], tempos: number[], porCompasso: number, primeiro: number): Compasso[] {
  const passo = (tempos.at(-1)! - tempos[0]!) / Math.max(1, tempos.length - 1);
  const grade = [...tempos, tempos.at(-1)! + passo];
  // O que soa no meio de cada tempo é o acorde dele.
  const noTempo = tempos.map((t, i) => {
    const meio = (t + grade[i + 1]!) / 2;
    return acordes.find((a) => a.em <= meio && meio < a.ate)?.nome ?? null;
  });
  const compassos: Compasso[] = [];
  for (let i = primeiro > 0 ? primeiro - porCompasso : 0; i < tempos.length; i += porCompasso) {
    const de = Math.max(0, i);
    const ate = Math.min(tempos.length, i + porCompasso);
    const nomes: Compasso['acordes'] = [];
    for (let j = de; j < ate; j += 1) if (noTempo[j] && nomes.at(-1)?.nome !== noTempo[j]) nomes.push({ nome: noTempo[j]!, tempo: j - i });
    // Um tempo só de outro acorde, no meio do compasso, costuma ser nota de passagem.
    const limpos = nomes.filter((n, k) => (nomes[k + 1]?.tempo ?? porCompasso) - n.tempo > 1 || nomes.length === 1 || k === nomes.length - 1 && porCompasso === 3);
    compassos.push({ em: tempos[de]!, ate: grade[ate]!, acordes: limpos.length ? limpos.filter((n, k) => limpos[k - 1]?.nome !== n.nome) : nomes.slice(0, 1) });
  }
  // Sobra sem acorde antes da música e o silêncio do fim não são compassos dela.
  while (compassos[0] && compassos[0].acordes.length === 0) compassos.shift();
  while (compassos.at(-1)?.acordes.length === 0) compassos.pop();
  return compassos;
}

/** O último acorde soando até sumir não é mais um compasso. */
function semCauda(compassos: Compasso[], som: Float32Array): Compasso[] {
  const forca = compassos.map((c) => {
    let s = 0;
    const [de, ate] = [Math.floor(c.em * HERTZ), Math.min(som.length, Math.floor(c.ate * HERTZ))];
    for (let i = de; i < ate; i += 1) s += som[i]! ** 2;
    return Math.sqrt(s / Math.max(1, ate - de));
  });
  const meio = [...forca].sort((a, b) => a - b)[Math.floor(forca.length / 2)] ?? 0;
  let fim = compassos.length;
  while (fim > 1 && forca[fim - 1]! < meio * 0.3) fim -= 1;
  return compassos.slice(0, fim);
}

/** O que sai de ouvir a gravação, antes de decidir andamento e compasso. É a parte demorada. */
export interface Ouvida {
  som: Float32Array;
  separados: Record<Instrumento, Float32Array> | null;
  r: Matriz;
  acordes: TrechoDeAcorde[];
  tom: string | null;
  todo: Float32Array;
  grave: Float32Array;
  notas: { outros: Nota[]; baixo: Nota[]; voz: Nota[] } | null;
  bateria: Toque[] | null;
  /** Os de uma escuta reaberta: as notas de onde eles saíram não ficam guardadas. */
  solos?: Solo[];
}

/** `som` e os `separados` em mono, 22.050 Hz. */
export async function ouvir(som: Float32Array, separados: Record<Instrumento, Float32Array> | null, modelos: Modelos, andou: Andou = () => undefined): Promise<Ouvida> {
  const r = retrato(som);
  andou(0.2);
  const chances = await modelos.acordes(entradaDoModelo(r), [1, r.linhas, FAIXAS_DO_MODELO]);
  if (chances.length !== r.linhas * SAIDAS) throw new Error('O modelo de acordes respondeu num tamanho inesperado.');
  andou(0.5);
  const crus = acharAcordes(chances, r.linhas);
  const tom = acharTom(crus);
  const acordes = crus.map((t): TrechoDeAcorde => ({ em: t.em, ate: t.ate, nome: nomeDoAcorde(t, tom), raiz: t.raiz, menor: ehMenor(t.tipo) }));
  const { todo, grave } = ataques(som);
  andou(0.6);
  let notas: Ouvida['notas'] = null;
  if (separados) {
    const outros = await notasDe(separados.outros, modelos, (f) => andou(0.6 + 0.14 * f));
    const graves = await notasDe(separados.baixo, modelos, (f) => andou(0.74 + 0.13 * f));
    const cantado = await notasDe(separados.voz, modelos, (f) => andou(0.87 + 0.13 * f));
    notas = {
      outros: lerNotas(outros.soando, outros.comecando, { de: 52, ate: 98 }),
      baixo: linhaDoBaixo(lerNotas(graves.soando, graves.comecando, { de: 26, ate: 62 }), separados.baixo),
      voz: linhaDaVoz(lerNotas(cantado.soando, cantado.comecando, { de: 43, ate: 84 }), separados.voz),
    };
  }
  andou(1);
  return { som, separados, r, acordes, tom: tom?.nome ?? null, todo, grave, notas, bateria: separados && acharBateria(separados.bateria) };
}

/** Uma escuta guardada, pronta para refazer a conta. Não precisa dos modelos: só refaz o que sai direto do som. */
export function reabrir(som: Float32Array, separados: Record<Instrumento, Float32Array> | null, antes: Pick<Analise, 'acordes' | 'tom' | 'solos' | 'baixo' | 'voz' | 'bateria'>): Ouvida {
  const { acordes, tom, solos, baixo, voz } = antes;
  return { som, separados, r: retrato(som), acordes, tom, ...ataques(som), notas: solos && { outros: [], baixo: baixo ?? [], voz: voz ?? [] }, bateria: separados ? acharBateria(separados.bateria) : antes.bateria ?? null, ...(solos && { solos }) };
}

/** Andamento, compassos, partes e solos. É rápido: dá para refazer quando a pessoa corrige o BPM ou o compasso. */
export function montar(o: Ouvida, pedido: Pedido): Analise {
  const bpm = acharBpm(o.todo, pedido.bpm);
  const tempos = acharTempos(o.todo, bpm);
  const vazio = { tom: o.tom, bpm, tempos: pedido.compasso ?? 4, duracao: o.som.length / HERTZ, acordes: o.acordes, compassos: [], partes: [], solos: o.solos ?? (o.notas && []), baixo: o.notas && o.notas.baixo, voz: o.notas && o.notas.voz, bateria: o.bateria };
  if (tempos.length < 8 || !o.tom) return vazio;
  const { compasso, primeiro: achado } = acharCompasso(tempos, o.acordes.filter((a) => a.nome).map((a) => a.em), o.grave, pedido.compasso);
  const desloca = (((pedido.desloca ?? 0) % compasso) + compasso) % compasso;
  const primeiro = (achado + desloca) % compasso;
  const compassos = semCauda(emCompassos(o.acordes, tempos, compasso, primeiro), o.som);
  const forca = o.separados && forcaPorCompasso(o.separados, HERTZ, compassos);
  const partes = acharPartes(o.r, compassos, forca);
  const base = { ...vazio, tempos: compasso, compassos, partes, ...(desloca && { desloca }) };
  if (!forca || !o.notas) return base;
  const solos = o.solos ?? acharSolos(o.notas.outros, compassos, forca.voz);
  // Parte sem voz que é quase toda solo ganha o nome.
  for (const p of partes) {
    if (p.nome !== 'Instrumental') continue;
    const cobre = solos.reduce((s, x) => s + Math.max(0, Math.min(p.ate, x.ate) - Math.max(p.em, x.em)), 0);
    if (cobre >= (p.ate - p.em) / 2) p.nome = 'Solo';
  }
  return { ...base, solos };
}
