import { type LugarNoBraco, lugaresNoBraco } from './braco.js';
import type { Nota } from './notas.js';
import type { Compasso } from './partes.js';

/**
 * Das notas ouvidas para a partitura. Quem toca nunca cai em cima do tempo, e escrever cada nota como ela soou dá uma
 * página que ninguém lê. Aqui cada nota vai para a figura simples mais perto, e dura até a seguinte da mesma mão.
 */

/** Partes em que se divide uma semínima: cabe a semicolcheia (3) e a tercina de colcheia (4). */
export const SEMINIMA = 12;

/** `sol8` e `fa8` soam uma oitava abaixo do que está escrito, como no violão e no contrabaixo. */
export type Clave = 'sol' | 'sol8' | 'fa' | 'fa8' | 'bateria';
export interface NotaNaPauta {
  /** Na altura que soa. Na bateria, a da tabela de quem escreve. */
  midi: number;
  /** De 0 (Dó) a 6 (Si). */ letra: number;
  /** -1 bemol, 1 sustenido. Na bateria, 1 é cabeça em x. */ altera: number;
  /** A do som: o Dó central é o Dó 4. */ oitava: number;
  /** Continua soando na figura seguinte. */ liga: boolean;
  /** Quando a partitura tem tablatura. */ braco?: LugarNoBraco;
}
export interface Figura { /** Do começo do compasso. */ em: number; dura: number; tercina: boolean; /** Sem nenhuma, é pausa. */ notas: NotaNaPauta[] }
export interface CompassoEscrito { em: number; ate: number; tempos: number; /** Nome da parte que começa aqui. */ parte: string | null; acordes: { nome: string; em: number }[]; pautas: Figura[][] }
export interface Partitura {
  tom: string | null;
  /** Sustenidos na armadura. Negativo é bemol. */
  armadura: number;
  tempos: number;
  bpm: number;
  claves: Clave[];
  compassos: CompassoEscrito[];
  afinacao?: readonly number[];
}

export interface PedidoDePartitura {
  notas: readonly Pick<Nota, 'nota' | 'em' | 'dura'>[];
  compassos: readonly Compasso[];
  partes?: readonly { nome: string; em: number }[];
  tom: string | null;
  tempos: number;
  bpm: number;
  /** `duas-maos` escreve em duas pautas, `linha` uma nota por vez, `acordes` tudo numa pauta e `bateria` sem altura. */
  jeito: 'duas-maos' | 'linha' | 'acordes' | 'bateria';
  /** Em `duas-maos` não precisa. */
  clave?: Clave;
  /** Com ela, cada nota ganha corda e casa. Da corda mais grave para a mais aguda. */
  afinacao?: readonly number[];
  /** Quem canta não cai no tempo como quem toca: perto da colcheia, fica a colcheia, e tercina só quando a música é feita delas. */
  solta?: boolean;
}

const QUINTAS: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
/** Quantos sustenidos (ou bemóis, negativo) o tom tem na armadura. */
export function armaduraDoTom(tom: string | null): number {
  const m = /^([A-G])(#|b)?(m?)$/.exec(tom ?? '');
  if (!m) return 0;
  const q = QUINTAS[m[1]!]! + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) - (m[3] ? 3 : 0);
  return q > 7 ? q - 12 : q < -7 ? q + 12 : q;
}

/** Como se escreve a nota no tom: as da escala sem sinal, e as de fora com o sinal que quem lê espera. */
export function escreverNota(midi: number, armadura: number): Omit<NotaNaPauta, 'liga'> {
  // Na roda das quintas, do terceiro grau menor ao quinto aumentado.
  let q = armadura - 3 + ((((midi * 7 - (armadura - 3)) % 12) + 12) % 12);
  if (q > 12) q -= 12;
  if (q < -8) q += 12;
  const letra = [3, 0, 4, 1, 5, 2, 6][(((q + 1) % 7) + 7) % 7]!;
  const altera = Math.floor((q + 1) / 7);
  return { midi, letra, altera, oitava: Math.floor((midi - altera) / 12) - 1 };
}

/** Onde cada peça fica na pauta, pelo número que os programas de música usam para ela. */
const NA_BATERIA: Record<number, [letra: number, oitava: number, x: number]> = { 36: [3, 4, 0], 38: [0, 5, 0], 42: [4, 5, 1], 43: [5, 4, 0], 47: [1, 5, 0], 49: [5, 5, 1], 50: [2, 5, 0] };
const PECA_EM_MIDI = { bumbo: 36, caixa: 38, chimbal: 42, prato: 49 } as const;
const TOM_EM_MIDI = { agudo: 50, medio: 47, surdo: 43 } as const;
/** O número da peça. O tambor vem como caixa, com `tom` dizendo qual é. */
export const notaDaPeca = ({ peca, tom }: { peca: keyof typeof PECA_EM_MIDI; tom?: keyof typeof TOM_EM_MIDI }): number => (tom ? TOM_EM_MIDI[tom] : PECA_EM_MIDI[peca]);
function escreverPeca(midi: number): Omit<NotaNaPauta, 'liga'> {
  const [letra, oitava, altera] = NA_BATERIA[midi] ?? NA_BATERIA[38]!;
  return { midi, letra, altera, oitava };
}

interface Batida { em: number; ate: number }
interface Medida { em: number; ate: number; tempos: number; primeira: number; acordes: Compasso['acordes'] }

/** Os compassos da música, mais os que faltam para caber nota antes do primeiro e depois do último. */
function medidas({ compassos, tempos, notas }: PedidoDePartitura): { lista: Medida[]; batidas: Batida[] } {
  const inteiros = compassos.map((c) => (c.ate - c.em) / tempos).sort((a, b) => a - b);
  const tempo = inteiros[Math.floor(inteiros.length / 2)]!;
  const todos: Compasso[] = compassos.map((c) => ({ ...c }));
  const primeira = Math.min(...notas.map((n) => n.em));
  const ultima = Math.max(...notas.map((n) => n.em));
  for (let i = 0; i < 4 && primeira < todos[0]!.em - tempo / 4; i += 1) todos.unshift({ em: todos[0]!.em - tempos * tempo, ate: todos[0]!.em, acordes: [] });
  for (let i = 0; i < 4 && ultima > todos.at(-1)!.ate - tempo / 8; i += 1) todos.push({ em: todos.at(-1)!.ate, ate: todos.at(-1)!.ate + tempos * tempo, acordes: [] });
  const batidas: Batida[] = [];
  const lista = todos.map((c): Medida => {
    const quantos = Math.max(1, Math.min(tempos, Math.round((c.ate - c.em) / tempo)));
    const m = { em: c.em, ate: c.ate, tempos: quantos, primeira: batidas.length, acordes: c.acordes };
    for (let b = 0; b < quantos; b += 1) batidas.push({ em: c.em + ((c.ate - c.em) * b) / quantos, ate: c.em + ((c.ate - c.em) * (b + 1)) / quantos });
    return m;
  });
  return { lista, batidas };
}

/** Em que tempo da música cai o instante, com a parte quebrada. */
function noTempo(batidas: Batida[], s: number): number {
  let [a, b] = [0, batidas.length - 1];
  while (a < b) { const m = (a + b + 1) >> 1; if (batidas[m]!.em <= s) a = m; else b = m - 1; }
  return a + (s - batidas[a]!.em) / (batidas[a]!.ate - batidas[a]!.em);
}

interface Toque { em: number; notas: { midi: number; ate: number; braco?: LugarNoBraco }[] }

/** Notas quase juntas são um acorde só: os dedos nunca descem no mesmo instante. */
function juntarAcordes(notas: PedidoDePartitura['notas']): { em: number; notas: { midi: number; ate: number }[] }[] {
  const grupos: { em: number; soma: number; notas: { midi: number; ate: number }[] }[] = [];
  for (const n of [...notas].sort((a, b) => a.em - b.em)) {
    const g = grupos.at(-1);
    if (g && n.em - g.em < 0.06 && !g.notas.some((x) => x.midi === n.nota)) { g.notas.push({ midi: n.nota, ate: n.em + n.dura }); g.soma += n.em; }
    else grupos.push({ em: n.em, soma: n.em, notas: [{ midi: n.nota, ate: n.em + n.dura }] });
  }
  return grupos.map((g) => ({ em: g.soma / g.notas.length, notas: g.notas }));
}

/** Leva cada toque para a semicolcheia ou a tercina mais perto. `tercinas` diz em que tempos vale a tercina. */
function acertarNoTempo(notas: PedidoDePartitura['notas'], batidas: Batida[], solta: boolean): { toques: Toque[]; tercinas: Set<number> } {
  const soltos = juntarAcordes(notas).map((g) => ({ ...g, em: noTempo(batidas, g.em) }));
  const porTempo = new Map<number, number[]>();
  for (const { em } of soltos) {
    const b = Math.floor(em + 0.1);
    const f = em - b;
    if (f > 0.1 && f < 0.9) porTempo.set(b, [...(porTempo.get(b) ?? []), f]);
  }
  const erro = (fs: number[], partes: number) => fs.reduce((s, f) => s + (f * partes - Math.round(f * partes)) ** 2 / partes ** 2, 0) / fs.length;
  // Uma tercina sozinha costuma ser só alguém fora do tempo: ela vale quando a música tem várias.
  const parecem = [...porTempo].filter(([, fs]) => fs.length < 3 && erro(fs, 3) < 0.0025 && erro(fs, 3) < erro(fs, 4) / 3).map(([b]) => b);
  const tercinas = new Set(parecem.length >= 3 && parecem.length >= porTempo.size * (solta ? 0.3 : 0.12) ? parecem : []);
  const toques = new Map<number, Toque>();
  for (const { em, notas: ns } of soltos) {
    const b = Math.floor(em + 0.1);
    const partes = tercinas.has(b) ? 3 : 4;
    const naColcheia = Math.round((em - b) * 2) / 2;
    const dentro = solta && partes === 4 && Math.abs(em - b - naColcheia) < 0.17 ? naColcheia : Math.round((em - b) * partes) / partes;
    const certo = Math.max(0, Math.round((b + dentro) * SEMINIMA));
    const t = toques.get(certo) ?? { em: certo, notas: [] };
    for (const n of ns) {
      const igual = t.notas.find((x) => x.midi === n.midi);
      const ate = noTempo(batidas, n.ate) * SEMINIMA;
      if (igual) igual.ate = Math.max(igual.ate, ate);
      else t.notas.push({ midi: n.midi, ate });
    }
    toques.set(certo, t);
  }
  return { toques: [...toques.values()].sort((a, b) => a.em - b.em), tercinas };
}

const MAO = 14;
/**
 * Que notas de cada toque são da mão esquerda. A mão não abre mais que uma nona larga e não pula sem precisar:
 * escolhe o caminho mais cômodo na música inteira.
 */
export function separarMaos(toques: readonly { em: number; notas: readonly { midi: number }[] }[]): number[] {
  interface Jeito { quantas: number; custo: number; antes: number; esq: number; dir: number }
  const passos: Jeito[][] = [];
  toques.forEach((t, i) => {
    const ns = t.notas.map((n) => n.midi).sort((a, b) => a - b);
    const tempo = i ? Math.max(0.25, (t.em - toques[i - 1]!.em) / SEMINIMA) : 1;
    passos.push(Array.from({ length: ns.length + 1 }, (_, k): Jeito => {
      const [e, d] = [ns.slice(0, k), ns.slice(k)];
      const abre = (l: number[]) => Math.max(0, (l.at(-1) ?? 0) - (l[0] ?? 0) - MAO) * 3 + Math.max(0, l.length - 5) * 10;
      const meio = (l: number[]) => (l[0]! + l.at(-1)!) / 2;
      const fora = Math.max(0, (e.at(-1) ?? 0) - 62) * 0.6 + Math.max(0, 57 - (d[0] ?? 99)) * 0.6;
      // Uma mão só fazendo tudo é pior quando as notas são distantes, e melhor quando estão juntas.
      const base = abre(e) + abre(d) + fora;
      const antes = passos[i - 1];
      const [esq, dir] = [e.length ? meio(e) : null, d.length ? meio(d) : null];
      if (!antes) return { quantas: k, custo: base, antes: 0, esq: esq ?? 48, dir: dir ?? 67 };
      let melhor: Jeito | null = null;
      antes.forEach((a, j) => {
        const pulo = (de: number, para: number | null) => (para === null ? 0 : Math.max(0, Math.abs(para - de) - 3) * (0.35 / Math.sqrt(tempo)));
        const custo = a.custo + base + pulo(a.esq, esq) + pulo(a.dir, dir);
        if (!melhor || custo < melhor.custo) melhor = { quantas: k, custo, antes: j, esq: esq ?? a.esq, dir: dir ?? a.dir };
      });
      return melhor!;
    }));
  });
  const saida: number[] = [];
  let j = (passos.at(-1) ?? []).reduce((m, x, i, l) => (x.custo < l[m]!.custo ? i : m), 0);
  for (let i = passos.length - 1; i >= 0; i -= 1) { saida[i] = passos[i]![j]!.quantas; j = passos[i]![j]!.antes; }
  return saida;
}

const FIGURAS = [48, 36, 24, 18, 12, 9, 6, 3];
/** O pedaço de `falta` que cabe numa figura só a partir daqui, sem esconder onde ficam os tempos. */
function figuraQueCabe(em: number, falta: number, tempos: number, pausa: boolean): number {
  const noTempo = em % SEMINIMA;
  if (noTempo) {
    const ateOTempo = SEMINIMA - noTempo;
    // A colcheia no contratempo pode virar semínima por cima do tempo, menos no meio do compasso de quatro.
    if (!pausa && noTempo === 6 && falta >= 12 && !(tempos === 4 && em + 6 === 24)) return falta >= 18 && !(tempos === 4 && em < 24 && em + 18 > 24) ? 18 : 12;
    return FIGURAS.find((f) => f <= falta && f <= ateOTempo)!;
  }
  const meio = tempos === 4 && em < 24 ? 24 - em : Infinity;
  return FIGURAS.find((f) => {
    if (f > falta) return false;
    if (pausa && (f === 36 || f === 18 || f === 9)) return false;
    // Só a semibreve e a mínima pontuada do primeiro tempo passam do meio.
    if (f > meio && !(em === 0 || (!pausa && em === 12 && f === 24))) return false;
    return true;
  })!;
}

type Som = { midi: number; braco?: LugarNoBraco }[];
type Escrever = (midi: number) => Omit<NotaNaPauta, 'liga'>;
/** Corta o que soa de `em` a `ate` em figuras que existem, dentro de um compasso. */
function emFiguras(em: number, ate: number, som: Som, continua: boolean, tempos: number, tercina: (tempo: number) => boolean, escrever: Escrever, cortes: Set<number>, saida: Figura[], pancada: boolean): void {
  while (em < ate) {
    const tempo = Math.floor(em / SEMINIMA);
    const corte = [...cortes].filter((c) => c > em && c < ate).sort((a, b) => a - b)[0] ?? ate;
    const ehTercina = tercina(tempo) && (em % SEMINIMA !== 0 || Math.min(ate, corte) - em < SEMINIMA);
    const dura = ehTercina ? Math.min(corte, (tempo + 1) * SEMINIMA) - em : figuraQueCabe(em, comecoDaTercina(em, corte, tercina) - em, tempos, som.length === 0);
    const liga = !pancada && (em + dura < ate || continua);
    saida.push({ em, dura, tercina: ehTercina, notas: som.map(({ midi, braco }) => ({ ...escrever(midi), liga, ...(braco && { braco }) })) });
    em += dura;
    // O que sobra de uma pancada é silêncio.
    if (pancada) som = [];
  }
}
/** Nota comprida que acaba no meio de um tempo de tercina para antes dele. */
function comecoDaTercina(em: number, ate: number, tercina: (tempo: number) => boolean): number {
  const ultimo = Math.floor(ate / SEMINIMA);
  return ate % SEMINIMA && tercina(ultimo) && ultimo * SEMINIMA > em ? ultimo * SEMINIMA : ate;
}

/** Os toques de uma pauta, do começo ao fim da música: cada um dura até o seguinte, a não ser que haja silêncio de verdade. */
function pautaInteira(toques: Toque[], fim: number, linha: boolean, tercinas: Set<number>): { em: number; ate: number; som: Som }[] {
  const saida: { em: number; ate: number; som: Som }[] = [];
  let agora = 0;
  toques.forEach((t, i) => {
    if (t.em > agora) saida.push({ em: agora, ate: t.em, som: [] });
    const proximo = toques[i + 1]?.em ?? Math.ceil((t.em + 1) / 48) * 48;
    const soou = Math.max(...t.notas.map((n) => n.ate));
    const silencio = linha ? SEMINIMA / 2 : SEMINIMA;
    let ate = Math.min(proximo, fim);
    if (proximo - soou >= silencio * 0.8) {
      // A nota para na metade de tempo seguinte, ou no fim do tempo quando ele é de tercina.
      const passo = tercinas.has(Math.floor(soou / SEMINIMA)) || tercinas.has(Math.floor(t.em / SEMINIMA)) ? SEMINIMA : SEMINIMA / 2;
      const parou = Math.max(Math.round(soou / passo), Math.floor(t.em / passo) + 1) * passo;
      if (ate - parou >= SEMINIMA / 2) ate = parou;
    }
    saida.push({ em: t.em, ate, som: t.notas.map(({ midi, braco }) => ({ midi, ...(braco && { braco }) })).sort((a, b) => a.midi - b.midi) });
    agora = ate;
  });
  if (agora < fim) saida.push({ em: agora, ate: fim, som: [] });
  return saida;
}

/** Nulo quando não há compassos ou notas para escrever. */
export function escreverPartitura(p: PedidoDePartitura): Partitura | null {
  if (!p.compassos.length || !p.notas.length) return null;
  const { lista, batidas } = medidas(p);
  const armadura = p.jeito === 'bateria' ? 0 : armaduraDoTom(p.tom);
  const { toques, tercinas } = acertarNoTempo(p.notas, batidas, p.solta ?? false);
  const fim = batidas.length * SEMINIMA;
  const cabem = toques.filter((t) => t.em < fim);
  // Pancada não tem duração: ela ocupa até a seguinte, no máximo um tempo.
  if (p.jeito === 'bateria') for (const t of cabem) for (const n of t.notas) n.ate = t.em + SEMINIMA;
  const escrever: Escrever = p.jeito === 'bateria' ? escreverPeca : (midi) => escreverNota(midi, armadura);
  let porPauta: Toque[][];
  if (p.jeito === 'duas-maos') {
    const quantas = separarMaos(cabem);
    const ordenados = cabem.map((t) => ({ ...t, notas: [...t.notas].sort((a, b) => a.midi - b.midi) }));
    porPauta = [ordenados.map((t, i) => ({ ...t, notas: t.notas.slice(quantas[i]!) })), ordenados.map((t, i) => ({ ...t, notas: t.notas.slice(0, quantas[i]!) }))].map((l) => l.filter((t) => t.notas.length));
  } else if (p.jeito === 'linha') porPauta = [cabem.map((t) => ({ ...t, notas: [t.notas.reduce((a, b) => (b.midi > a.midi ? b : a))] }))];
  else porPauta = [cabem];
  if (p.afinacao) {
    const lugares = lugaresNoBraco(porPauta[0]!.map((t) => ({ em: t.em / SEMINIMA, notas: t.notas.map((n) => n.midi) })), p.afinacao);
    porPauta[0]!.forEach((t, i) => t.notas.forEach((n) => { const l = lugares[i]?.get(n.midi); if (l) n.braco = l; }));
    // Várias notas juntas que a mão não faz não foram tocadas assim. Na linha de uma nota só, ela fica sem o lugar.
    if (p.jeito === 'acordes') porPauta[0] = porPauta[0]!.map((t) => ({ ...t, notas: t.notas.filter((n) => n.braco) })).filter((t) => t.notas.length);
  }
  const inteiras = porPauta.map((t) => pautaInteira(t, fim, p.jeito === 'linha' || p.jeito === 'bateria', tercinas));

  const compassos = lista.map((m): CompassoEscrito => {
    const [ini, acaba] = [m.primeira * SEMINIMA, (m.primeira + m.tempos) * SEMINIMA];
    // Compasso incompleto no começo: os tempos que faltam são os primeiros.
    const falta = m === lista[0] ? p.tempos - m.tempos : 0;
    const acordes = m.acordes.map((a) => ({ nome: a.nome, em: Math.max(0, a.tempo - falta) * SEMINIMA })).filter((a) => a.em < m.tempos * SEMINIMA);
    const cortes = new Set(acordes.map((a) => a.em));
    const parte = p.partes?.find((x) => x.em >= m.em - 0.05 && x.em < m.ate - 0.05)?.nome ?? null;
    const pautas = inteiras.map((pauta, i) => {
      const figuras: Figura[] = [];
      for (const { em, ate, som } of pauta) {
        const [a, b] = [Math.max(em, ini), Math.min(ate, acaba)];
        if (a < b) emFiguras(a - ini, b - ini, som, som.length > 0 && ate > acaba, m.tempos, (t) => tercinas.has(m.primeira + t), escrever, i === 0 ? cortes : new Set(), figuras, p.jeito === 'bateria');
      }
      return figuras;
    });
    return { em: m.em, ate: m.ate, tempos: m.tempos, parte, acordes, pautas };
  });
  const claves: Clave[] = p.jeito === 'duas-maos' ? ['sol', 'fa'] : [p.clave ?? (p.jeito === 'bateria' ? 'bateria' : 'sol')];
  return { tom: p.tom, armadura, tempos: p.tempos, bpm: p.bpm, claves, compassos, ...(p.afinacao && { afinacao: p.afinacao }) };
}
