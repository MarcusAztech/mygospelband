import type { EscalaDoTom, InstrumentoEscala, LugarDaEscala, TipoEscala } from '@mgb/contratos';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from './cordas.js';
import { classeDe, grausDoTom } from './graus.js';

/** A escala de um tom, sem banco: as notas, onde elas ficam no instrumento e o caminho para praticar. */

const SOLFEJO: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
/** Os graus da pentatônica: saem as notas a meio tom da vizinha. */
const PENTA = { maior: [1, 2, 3, 5, 6], menor: [1, 3, 4, 5, 7] };
/** O dedo indicador recua uma casa e o mínimo alcança a quarta depois dele. */
const CASAS = 5;
/** Depois da casa 12 o desenho se repete, e no violão a mão não chega bem. */
const ULTIMA_CASA = 12;
const DO_CENTRAL = 60;

type Posicao = LugarDaEscala['posicoes'][number];
const idaEVolta = <T>(subida: T[]) => [...subida, ...subida.slice(0, -1).reverse()];

function lugarNoBraco(afinacao: number[], de: number, classes: number[]): LugarDaEscala | null {
  const casas = Array.from({ length: CASAS }, (_, i) => de + i);
  // A mesma altura pode cair em duas cordas: fica a da corda mais fina, que vem depois.
  const porAltura = new Map<number, Posicao>();
  afinacao.forEach((solta, i) => casas.forEach((casa) => {
    if (classes.includes((solta + casa) % 12)) porAltura.set(solta + casa, { corda: afinacao.length - i, casa });
  }));
  const alturas = [...porAltura.keys()].sort((a, b) => a - b);
  const tonica = alturas.find((n) => n % 12 === classes[0] && porAltura.has(n + 12));
  if (tonica === undefined) return null;
  const notas = idaEVolta(alturas.filter((n) => n >= tonica && n <= tonica + 12));
  return { casas, posicoes: alturas.map((n) => porAltura.get(n)!), caminho: notas.map((n) => porAltura.get(n)!), notas };
}

/** Perto da pestana e com a tônica em cada uma das duas cordas mais grossas, do grave para o agudo do braço. */
function lugaresNoBraco(afinacao: number[], classes: number[]): LugarDaEscala[] {
  const daTonica = afinacao.slice(0, 2).map((solta) => Math.max(0, ((classes[0]! - solta) % 12 + 12) % 12 - 1));
  const inicios = [...new Set([...(daTonica.includes(1) ? [] : [0]), ...daTonica])].sort((a, b) => a - b);
  return inicios.filter((de) => de + CASAS - 1 <= ULTIMA_CASA).map((de) => lugarNoBraco(afinacao, de, classes)).filter((l) => l !== null);
}

export function escalaDoTom(tom: string, tipo: TipoEscala, instrumento: InstrumentoEscala): Omit<EscalaDoTom, 'musicas'> | null {
  const lido = grausDoTom(tom);
  if (!lido) return null;
  const menor = lido.tom.endsWith('m');
  const letras = lido.graus.map((g) => /^[A-G][#b]?/.exec(g.acorde)![0]);
  const graus = tipo === 'completa' ? [1, 2, 3, 4, 5, 6, 7] : PENTA[menor ? 'menor' : 'maior'];
  const notas = graus.map((grau) => {
    const letra = letras[grau - 1]!;
    return { grau, nome: SOLFEJO[letra[0]!]! + letra.slice(1).replace('b', '♭'), classe: classeDe(letra) };
  });
  const classes = notas.map((n) => n.classe);
  const afinacao = instrumento === 'teclado' ? null : instrumento === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const tonica = DO_CENTRAL + classes[0]!;
  const lugares = afinacao ? lugaresNoBraco(afinacao, classes) : [{
    casas: [], posicoes: [], caminho: [], notas: idaEVolta([...classes.map((c) => tonica + (c - classes[0]! + 12) % 12), tonica + 12]),
  }];
  return { tom: lido.tom, tipo, relativo: menor ? letras[2]! : `${letras[5]!}m`, instrumento, afinacao, notas, lugares };
}
