/** Como se faz o acorde que está na cifra: as notas e uma posição da mão no violão. Sem React, para poder testar. */

const LETRAS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const classe = (nota: string) => (LETRAS[nota[0]!]! + (nota[1] === '#' ? 1 : nota[1] === 'b' ? 11 : 0)) % 12;

export interface AcordeLido {
  /** Classe da nota (Dó = 0) que dá nome ao acorde. */
  raiz: number;
  /** Nota do baixo; é a própria raiz quando não há barra. */
  baixo: number;
  /** Distância de cada nota até a raiz, em semitons (0 a 11), em ordem. */
  intervalos: number[];
  /** Intervalos que a mão pode deixar de fora sem o acorde mudar de cara. */
  dispensaveis: number[];
  /** Nome de cada nota (pela classe) como se escreve neste acorde: a terça de Mi é Sol#, e não Lá♭. */
  nomes: Record<number, string>;
}

const GRAUS = [['C', 'Dó'], ['D', 'Ré'], ['E', 'Mi'], ['F', 'Fá'], ['G', 'Sol'], ['A', 'Lá'], ['B', 'Si']] as const;

function escrever(raiz: string, intervalos: number[], baixo: string | undefined): Record<number, string> {
  const tem = (n: number) => intervalos.includes(n);
  // Quantas letras acima da raiz fica cada intervalo. A nona aumentada, a 11ª aumentada e a 13ª menor mudam de letra.
  const letras = [0, 1, 1, tem(4) ? 1 : 2, 2, 3, tem(7) ? 3 : 4, 4, tem(7) ? 5 : 4, 5, 6, 6];
  const de = GRAUS.findIndex(([l]) => l === raiz[0]);
  const nomes: Record<number, string> = {};
  const por = (n: number, grau: number) => {
    const [letra, nome] = GRAUS[grau % 7]!;
    const desvio = ((n - LETRAS[letra]! + 18) % 12) - 6;
    // Dobrado bemol e dobrado sustenido só atrapalham: fica o nome comum.
    if (Math.abs(desvio) <= 1) nomes[n] = nome + ['♭', '', '#'][desvio + 1]!;
  };
  for (const i of intervalos) por((classe(raiz) + i) % 12, de + letras[i]!);
  if (baixo) por(classe(baixo), GRAUS.findIndex(([l]) => l === baixo[0]));
  return nomes;
}

/** Lê o nome como se escreve no Brasil: "º" é diminuto com sétima, "7M" e "7+" são a sétima maior, "4" troca a terça. Nulo se há sinal desconhecido. */
export function lerAcorde(acorde: string): AcordeLido | null {
  const m = /^\(?([A-G][#b]?)([^/]*?)(?:\/([A-G][#b]?))?\)?$/.exec(acorde);
  if (!m) return null;
  let resto = m[2]!.replace(/[(),]/g, ' ').trim();
  let terca: number | null = 4;
  let quinta = 7;
  const mais = new Set<number>();
  const come = (padrao: RegExp) => {
    const achou = padrao.exec(resto);
    if (achou) resto = resto.slice(achou[0].length).trimStart();
    return achou;
  };
  let maior = false;
  if (come(/^(?:maj|M)/)) maior = true;
  else if (come(/^(?:dim7?|º7?|°7?)/)) { terca = 3; quinta = 6; mais.add(9); }
  else if (come(/^ø7?/)) { terca = 3; quinta = 6; mais.add(10); }
  else if (come(/^(?:min|m|-)/)) terca = 3;
  if (resto === '5') { terca = null; resto = ''; }
  while (resto) {
    if (come(/^(?:7M|7\+|M7|maj7)/)) mais.add(11);
    else if (come(/^(?:aug|\+(?!\d))/)) quinta = 8;
    else if (come(/^sus2/)) { terca = null; mais.add(2); }
    else if (come(/^sus4?/)) { terca = null; mais.add(5); }
    else if (come(/^add/)) continue;
    else {
      const n = come(/^([#b+-]?)(\d+)([+-]?)/);
      if (!n) return null;
      const desvio = /[#+]/.test(n[1]! + n[3]!) ? 1 : /[b-]/.test(n[1]! + n[3]!) ? -1 : 0;
      switch (n[2]) {
        case '4': if (desvio) mais.add(5 + desvio); else { terca = null; mais.add(5); } break;
        case '5': quinta = 7 + desvio; break;
        case '6': mais.add(9 + desvio); break;
        case '7': mais.add(maior ? 11 : 10); break;
        case '2': case '9': mais.add(2 + desvio); if (maior && n[2] === '9') mais.add(11); break;
        case '11': mais.add(5 + desvio); break;
        case '13': mais.add(9 + desvio); break;
        default: return null;
      }
    }
  }
  const raiz = classe(m[1]!);
  const setima = mais.has(10) || mais.has(11);
  const dispensaveis = [
    ...(quinta === 7 && terca !== null && mais.size > 0 ? [7] : []),
    // "A9" e "D9" da cifra brasileira: no violão, a nona costuma tomar o lugar da terça.
    ...(!setima && mais.has(2) && terca !== null ? [terca] : []),
  ];
  const intervalos = [...new Set([0, ...(terca === null ? [] : [terca]), quinta, ...mais])].sort((a, b) => a - b);
  return { raiz, baixo: m[3] ? classe(m[3]) : raiz, intervalos, dispensaveis, nomes: escrever(m[1]!, intervalos, m[3]) };
}

export const AFINACAO_VIOLAO = [40, 45, 50, 55, 59, 64];
export const AFINACAO_BAIXO = [28, 33, 38, 43];
/** Da corda mais grossa para a mais fina; nulo é corda que não se toca. */
export type Forma = (number | null)[];

const X = null;
/** Posições abertas que todo violonista aprende primeiro. O resto sai das formas que andam pelo braço. */
const ABERTAS: Record<string, Forma> = {
  'C 0,4,7': [X, 3, 2, 0, 1, 0], 'D 0,4,7': [X, X, 0, 2, 3, 2], 'G 0,4,7': [3, 2, 0, 0, 0, 3],
  // O mesmo Fá sem pestana inteira das aulas.
  'F 0,4,7': [X, X, 3, 2, 1, 1],
  'D 0,3,7': [X, X, 0, 2, 3, 1],
  'C 0,4,7,10': [X, 3, 2, 3, 1, 0], 'D 0,4,7,10': [X, X, 0, 2, 1, 2], 'G 0,4,7,10': [3, 2, 0, 0, 0, 1], 'B 0,4,7,10': [X, 2, 1, 2, 0, 2],
  'D 0,3,7,10': [X, X, 0, 2, 1, 1],
  'C 0,4,7,11': [X, 3, 2, 0, 0, 0], 'D 0,4,7,11': [X, X, 0, 2, 2, 2], 'F 0,4,7,11': [X, X, 3, 2, 1, 0], 'G 0,4,7,11': [3, 2, 0, 0, 0, 2],
  'C 0,5,7': [X, 3, 3, 0, 1, 1], 'D 0,5,7': [X, X, 0, 2, 3, 3], 'G 0,5,7': [3, 3, 0, 0, 1, 3],
  'C 0,2,4,7': [X, 3, 2, 0, 3, 0], 'D 0,2,4,7': [X, X, 0, 2, 3, 0], 'E 0,2,4,7': [0, 2, 4, 1, 0, 0], 'G 0,2,4,7': [3, 2, 0, 2, 0, 3],
  'C 0,4,7,9': [X, 3, 2, 2, 1, 0], 'D 0,4,7,9': [X, X, 0, 2, 0, 2], 'G 0,4,7,9': [3, 2, 0, 0, 0, 0],
  'D 0,3,7,9': [X, X, 0, 2, 0, 1],
};

/** Formas que andam pelo braço, contadas a partir da casa onde está a raiz, na corda 6, 5 ou 4. */
const MOVEIS: Record<string, Forma[]> = {
  '0,4,7': [[0, 2, 2, 1, 0, 0], [X, 0, 2, 2, 2, 0]],
  '0,3,7': [[0, 2, 2, 0, 0, 0], [X, 0, 2, 2, 1, 0]],
  '0,4,7,10': [[0, 2, 0, 1, 0, 0], [X, 0, 2, 0, 2, 0]],
  '0,3,7,10': [[0, 2, 0, 0, 0, 0], [X, 0, 2, 0, 1, 0]],
  '0,4,7,11': [[0, X, 1, 1, 0, X], [X, 0, 2, 1, 2, 0]],
  '0,5,7': [[0, 2, 2, 2, 0, 0], [X, 0, 2, 2, 3, 0]],
  '0,5,7,10': [[0, 2, 0, 2, 0, 0], [X, 0, 2, 0, 3, 0]],
  '0,2,7': [[X, 0, 2, 2, 0, 0]],
  '0,2,4,7': [[X, 0, 2, 2, 0, 0]],
  '0,7': [[0, 2, 2, X, X, X], [X, 0, 2, 2, X, X]],
  '0,3,6,10': [[X, 0, 1, 0, 1, X], [0, X, 0, 0, -1, X]],
  '0,3,6,9': [[X, 0, 1, -1, 1, X], [0, X, -1, 0, -1, X], [X, X, 0, 1, 0, 1]],
  '0,4,7,9': [[0, 2, 2, 1, 2, 0], [X, 0, 2, 2, 2, 2]],
  '0,3,7,9': [[0, 2, 2, 0, 2, 0], [X, 0, 2, 2, 1, 2]],
  '0,2,4,7,10': [[0, 2, 0, 1, 0, 2], [X, 0, -1, 0, 0, 0]],
  '0,2,3,7,10': [[0, 2, 0, 0, 0, 2], [X, 0, -2, 0, 0, 0]],
  '0,2,4,7,11': [[0, 2, 1, 1, 0, 2], [X, 0, -1, 1, 0, X]],
  '0,1,4,7,10': [[0, 2, 0, 1, 0, 1], [X, 0, -1, 0, -1, X]],
  '0,3,4,7,10': [[X, 0, -1, 0, 1, X]],
  '0,4,7,9,10': [[0, X, 0, 1, 2, X], [X, 0, 2, 0, 2, 2]],
  '0,3,5,7,10': [[0, X, 0, 0, -2, X], [X, 0, 0, 0, 1, 0]],
};
/** Só para quem pede outra forma: a do Ré, levada para cima nas quatro cordas finas. */
const NAS_FINAS: Record<string, Forma> = { '0,4,7': [X, X, 0, 2, 3, 2], '0,3,7': [X, X, 0, 2, 3, 1] };
/** Mais para cima que isso, o corpo do violão atrapalha a mão. */
const CASA_MAIS_ALTA = 10;
const NOMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** As formas que andam, já na casa onde dão este acorde, da mais perto da pestana para a mais longe. */
function noLugar(a: AcordeLido, formas: Forma[]): Forma[] {
  const opcoes = formas.flatMap((forma) => {
    const naCorda = AFINACAO_VIOLAO[forma.findIndex((c) => c !== null)]! % 12;
    const casa = (a.raiz - naCorda + 12) % 12;
    // Sem casa para trás da pestana do braço.
    return forma.some((c) => c !== null && c + casa < 0) ? [] : [{ casa, forma: forma.map((c) => (c === null ? null : c + casa)) }];
  });
  return opcoes.sort((x, y) => x.casa - y.casa).map((o) => o.forma);
}

function conhecida(a: AcordeLido): Forma | null {
  const chave = a.intervalos.join(',');
  const aberta = ABERTAS[`${NOMES[a.raiz]} ${chave}`];
  if (aberta) return aberta;
  return noLugar(a, MOVEIS[chave] ?? [])[0] ?? null;
}

/** Quanto a posição dá trabalho; nulo quando a mão não alcança. */
function trabalho(forma: Forma): number | null {
  const presas = forma.flatMap((c, i) => (c ? [{ c, i }] : []));
  const soltas = forma.filter((c) => c === 0).length;
  if (presas.length === 0) return -soltas * 0.6;
  const min = Math.min(...presas.map((p) => p.c));
  const max = Math.max(...presas.map((p) => p.c));
  if (max - min > 3 || (max - min === 3 && min > 4 && presas.length > 4)) return null;
  const naMenor = presas.filter((p) => p.c === min);
  // Pestana: um dedo só, e nenhuma corda solta ou muda embaixo dele.
  const deitado = naMenor.length > 1 && forma.slice(naMenor[0]!.i, naMenor.at(-1)!.i + 1).every((c) => c !== null && c >= min);
  const soltos = presas.length;
  const comPestana = presas.length - naMenor.length + 1;
  if (soltos > 4 && (!deitado || comPestana > 4)) return null;
  const pestana = soltos > 4 || (deitado && naMenor.length > 2);
  return min * 1.2 + (max - min) * 0.6 + (pestana ? comPestana + 1.5 : soltos) - soltas * 0.6;
}

/** Deixar de tocar as cordas graves é comum até o Ré solto; tocar só as três finas é o último recurso. */
const SEM_GRAVES = [0, 0.8, 2.2, 7];

/** A posição do acorde no violão, com o baixo certo na corda mais grossa que toca. A que não é das conhecidas (baixo trocado, acorde raro) é procurada no braço. */
export function formaNoViolao(a: AcordeLido): Forma | null {
  const pronta = a.baixo === a.raiz ? conhecida(a) : null;
  if (pronta) return pronta;
  const todas = a.intervalos.map((i) => (a.raiz + i) % 12);
  const obrigatorias = new Set([...a.intervalos.filter((i) => !a.dispensaveis.includes(i)).map((i) => (a.raiz + i) % 12), a.baixo]);
  const permitidas = new Set([...todas, a.baixo]);
  let melhor: { forma: Forma; custo: number } | null = null;
  const montar = (corda: number, forma: Forma, casas: number[]) => {
    if (corda === 6) {
      const soam = forma.flatMap((c, i) => (c === null ? [] : [(AFINACAO_VIOLAO[i]! + c) % 12]));
      if (soam.length < 3 || [...obrigatorias].some((n) => !soam.includes(n))) return;
      const base = trabalho(forma);
      if (base === null) return;
      const primeira = forma.findIndex((c) => c !== null);
      const mudasEmCima = forma.slice(primeira).filter((c) => c === null).length;
      const faltam = todas.filter((n) => !soam.includes(n)).length;
      const custo = base + SEM_GRAVES[primeira]! + mudasEmCima * 2.5 + faltam * 2;
      if (!melhor || custo < melhor.custo) melhor = { forma, custo };
      return;
    }
    const comecou = forma.some((c) => c !== null);
    // Corda muda só antes do baixo ou nas mais finas, nunca no meio.
    if (!comecou || forma.at(-1) === null || corda >= 4) montar(corda + 1, [...forma, null], casas);
    if (comecou && forma.at(-1) === null) return;
    for (const casa of casas) {
      const nota = (AFINACAO_VIOLAO[corda]! + casa) % 12;
      if (comecou ? permitidas.has(nota) : nota === a.baixo) montar(corda + 1, [...forma, casa], casas);
    }
  };
  for (let de = 1; de <= 9; de += 1) montar(0, [], [0, de, de + 1, de + 2, de + 3]);
  return (melhor as { forma: Forma } | null)?.forma ?? null;
}

/** A forma de sempre e as outras que andam pelo braço, subindo. Com o baixo trocado, só a de sempre. */
export function formasNoViolao(a: AcordeLido): Forma[] {
  const primeira = formaNoViolao(a);
  if (!primeira) return [];
  if (a.baixo !== a.raiz) return [primeira];
  const chave = a.intervalos.join(',');
  const outras = noLugar(a, [...(MOVEIS[chave] ?? []), ...(NAS_FINAS[chave] ? [NAS_FINAS[chave]] : [])])
    .filter((f) => String(f) !== String(primeira) && f.find((c) => c !== null)! <= CASA_MAIS_ALTA);
  return [primeira, ...outras];
}

/** Notas para o teclado: o baixo embaixo e o acorde a partir do Dó central. */
export function notasNoTeclado(a: AcordeLido): number[] {
  const mao = a.intervalos.map((i) => 60 + a.raiz + i);
  if (a.baixo === a.raiz) return mao;
  return [mao[0]! - ((a.raiz - a.baixo + 12) % 12), ...mao.filter((n) => n % 12 !== a.baixo)];
}

/** Quantas notas cabem numa mão sem aperto. */
const NOTAS_NA_MAO = 4;
/** Inversão que começa acima do Sol central desce uma oitava, para ficar no meio do teclado. */
const MAIS_AGUDA = 67;

/** O acorde e as inversões dele, na ordem. Com o baixo trocado ou com notas demais para a mão, só o acorde. */
export function formasNoTeclado(a: AcordeLido): number[][] {
  const mao = notasNoTeclado(a);
  if (a.baixo !== a.raiz || mao.length > NOTAS_NA_MAO) return [mao];
  return mao.map((_, vez) => {
    const invertido = [...mao.slice(vez), ...mao.slice(0, vez).map((n) => n + 12)];
    return vez > 0 && invertido[0]! > MAIS_AGUDA ? invertido.map((n) => n - 12) : invertido;
  });
}

/** Um dedo por casa, com as soltas: a mão não sai do lugar, e nenhuma nota aparece em duas cordas. */
const CASAS_DO_BAIXO = 4;

/** Onde estão as notas do acorde no contrabaixo, da corda mais grossa para a mais fina. */
export function notasNoBaixo(a: AcordeLido): { corda: number; casa: number }[] {
  const classes = new Set([...a.intervalos.map((i) => (a.raiz + i) % 12), a.baixo]);
  return AFINACAO_BAIXO.flatMap((solta, i) => Array.from({ length: CASAS_DO_BAIXO + 1 }, (_, casa) => casa)
    .filter((casa) => classes.has((solta + casa) % 12)).map((casa) => ({ corda: AFINACAO_BAIXO.length - i, casa })));
}
