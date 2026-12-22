import type { AcordeEmGrau, GrauDoTom, MusicaEmGraus, PapelDoGrau, TeoriaEmGraus } from '@mgb/contratos';
import { partesNoTom } from './treino.js';

/** Teoria em graus, sem banco: os sete acordes de um tom e os acordes de uma música escritos em algarismos. */

type Qualidade = '' | 'm' | '°';
interface Modo { passos: number[]; qualidades: Qualidade[]; papeis: PapelDoGrau[]; caminhos: number[][]; algarismos: string[] }

const REPOUSO = 'repouso', PREPARACAO = 'preparacao', TENSAO = 'tensao';
/** `algarismos`: um para cada semitom a partir da tônica. */
const MAIOR: Modo = {
  passos: [0, 2, 4, 5, 7, 9, 11],
  qualidades: ['', 'm', 'm', '', '', 'm', '°'],
  papeis: [REPOUSO, PREPARACAO, REPOUSO, PREPARACAO, TENSAO, REPOUSO, TENSAO],
  caminhos: [[1, 5, 6, 4], [6, 4, 1, 5], [1, 6, 4, 5], [2, 5, 1]],
  algarismos: ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'],
};
const MENOR: Modo = {
  passos: [0, 2, 3, 5, 7, 8, 10],
  qualidades: ['m', '°', '', 'm', 'm', '', ''],
  papeis: [REPOUSO, PREPARACAO, REPOUSO, PREPARACAO, TENSAO, REPOUSO, TENSAO],
  caminhos: [[1, 6, 3, 7], [1, 4, 6, 7], [6, 7, 1]],
  algarismos: ['I', 'bII', 'II', 'III', '#III', 'IV', '#IV', 'V', 'VI', '#VI', 'VII', '#VII'],
};

const LETRAS = 'CDEFGAB';
const NATURAIS = [0, 2, 4, 5, 7, 9, 11];
const EM_BEMOL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTA = /^([A-G])([#b]?)/;
const resto12 = (n: number) => ((n % 12) + 12) % 12;

export function classeDe(nota: string): number {
  const [, letra, acidente] = NOTA.exec(nota)!;
  return resto12(NATURAIS[LETRAS.indexOf(letra!)]! + (acidente === '#' ? 1 : acidente === 'b' ? -1 : 0));
}

/** As sete notas, uma letra para cada. Nulo se alguma precisa de dois sustenidos ou dois bemóis. */
function escrever(tonica: string, passos: number[]): string[] | null {
  const letra = LETRAS.indexOf(tonica[0]!);
  const notas = passos.map((passo, i) => {
    const j = (letra + i) % 7;
    const desvio = resto12(classeDe(tonica) + passo - NATURAIS[j]! + 6) - 6;
    return Math.abs(desvio) > 1 ? null : LETRAS[j]! + (desvio === 1 ? '#' : desvio === -1 ? 'b' : '');
  });
  return notas.every((n) => n !== null) ? notas : null;
}

function lerTom(tom: string) {
  const m = /^([A-G][#b]?)(m?)$/.exec(tom);
  if (!m) return null;
  const modo = m[2] ? MENOR : MAIOR;
  const classe = classeDe(m[1]!);
  // A# maior teria dois sustenidos na mesma nota; Bb é o mesmo som e se lê. G# menor não tem esse problema, Ab menor também não.
  const outros = [EM_BEMOL[classe]!, EM_BEMOL[classe]!.replace(/^(.)b$/, (_, l: string) => `${LETRAS[(LETRAS.indexOf(l) + 6) % 7]}#`)];
  for (const tonica of [m[1]!, ...outros]) {
    const escala = escrever(tonica, modo.passos);
    if (escala) return { nome: tonica + m[2], classe, modo, escala };
  }
  return null;
}

/** O acorde em posição fundamental, a partir da tônica mais próxima do dó central. */
const noTeclado = (tonica: number, semitons: number, formato: number[]) => {
  const base = 55 + resto12(tonica - 55) + semitons;
  return formato.map((i) => base + i);
};
const TRIADES: Record<Qualidade, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '°': [0, 3, 6] };
const algarismo = (romano: string, q: Qualidade) => (q === '' ? romano : romano.replace(/[IV]+/, (r) => r.toLowerCase()) + (q === '°' ? '°' : ''));

export function grausDoTom(tom: string): Pick<TeoriaEmGraus, 'tom' | 'graus' | 'caminhos'> | null {
  const lido = lerTom(tom);
  if (!lido) return null;
  const { nome, classe, modo, escala } = lido;
  const graus: GrauDoTom[] = modo.passos.map((passo, i) => {
    const q = modo.qualidades[i]!;
    return {
      numero: i + 1, romano: algarismo(modo.algarismos[passo]!, q), acorde: escala[i]! + q, papel: modo.papeis[i]!,
      notas: noTeclado(classe, passo, TRIADES[q]),
    };
  });
  return { tom: nome, graus, caminhos: modo.caminhos };
}

/** Sons que não são nem maiores nem menores, na ordem em que valem. */
const ESPECIAIS: { se: RegExp; sinal: string; formato: number[] }[] = [
  { se: /sus2/, sinal: 'sus', formato: [0, 2, 7] },
  { se: /sus|^4/, sinal: 'sus', formato: [0, 5, 7] },
  { se: /aug|^\+|#5/, sinal: '+', formato: [0, 4, 8] },
  { se: /^5/, sinal: '5', formato: [0, 7, 12] },
];

function emGrau(acorde: string, classe: number, modo: Modo): AcordeEmGrau | null {
  const m = /^\(?([A-G][#b]?)([^/]*)/.exec(acorde);
  if (!m) return null;
  const semitons = resto12(classeDe(m[1]!) - classe);
  const tipo = m[2]!;
  const posicao = modo.passos.indexOf(semitons);
  const romano = modo.algarismos[semitons]!;
  const especial = ESPECIAIS.find((e) => e.se.test(tipo));
  if (especial) {
    return { acorde, romano: romano + especial.sinal, doTom: posicao >= 0 && especial.sinal !== '+', notas: noTeclado(classe, semitons, especial.formato) };
  }
  const menor = /^(m(?!aj)|-)/.test(tipo);
  const q: Qualidade = /dim|[º°ø]/.test(tipo) || (menor && /b5|5-/.test(tipo)) ? '°' : menor ? 'm' : '';
  return { acorde, romano: algarismo(romano, q), doTom: posicao >= 0 && modo.qualidades[posicao] === q, notas: noTeclado(classe, semitons, TRIADES[q]) };
}

/** A cifra em graus, no tom pedido. Música menor não vira maior: quando o modo é outro, ela fica no tom do culto. */
export function musicaEmGraus(titulo: string, tomDoCulto: string, letra: Parameters<typeof partesNoTom>[0], tomPedido: string): MusicaEmGraus | null {
  const doCulto = lerTom(tomDoCulto);
  const pedido = lerTom(tomPedido);
  if (!doCulto) return null;
  const { nome, classe, modo } = pedido?.modo === doCulto.modo ? pedido : doCulto;
  const partes = (partesNoTom(letra, nome) ?? []).flatMap(({ parte, acordes }) => {
    const emGraus = acordes.filter((a, i) => a !== acordes[i - 1]).map((a) => emGrau(a, classe, modo)).filter((a) => a !== null);
    return emGraus.length ? [{ parte, acordes: emGraus }] : [];
  });
  return partes.length ? { titulo, tom: nome, partes } : null;
}
