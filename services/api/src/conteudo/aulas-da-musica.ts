import type { InstrumentoEnsino, Treino } from '@mgb/contratos';
import { formaDe } from './cordas.js';
import { simplificar } from './treino.js';
import { buscarAula, TRILHAS } from './trilhas.js';

/*
 * Liga a música do culto à trilha: que aula ensina o acorde, o compasso ou o andamento que ela pede.
 * Só aponta o que tem aula de verdade; o resto fica de fora em vez de mandar para uma aula parecida.
 */

type Musica = Pick<Treino, 'tom' | 'bpm' | 'compasso'> & { cifra?: string[] | null };

/** Acordes que cada aula ensina, pelo nome escrito na cifra. */
export const ACORDES_DA_AULA: Partial<Record<InstrumentoEnsino, Record<string, string[]>>> = {
  violao: {
    'violao-2-1': ['Em'], 'violao-2-2': ['C', 'G'], 'violao-2-3': ['D'], 'violao-2-4': ['Am', 'F'],
    'violao-4-1': ['Bm'], 'violao-4-2': ['D/F#', 'G/B'], 'violao-4-3': ['Cadd9', 'Em7', 'Dsus4'],
    'violao-5-1': ['A', 'E'], 'violao-5-2': ['D7', 'G7', 'E7'], 'violao-7-2': ['Dm'], 'violao-7-4': ['B7'],
  },
  teclado: {
    'teclado-2-1': ['C'], 'teclado-2-2': ['G', 'Am', 'F'], 'teclado-2-6': ['D', 'Em'],
    'teclado-4-1': ['Gsus4', 'Dsus4'], 'teclado-4-2': ['Cadd9', 'Em7'], 'teclado-4-3': ['D/F#', 'G/B'], 'teclado-4-4': ['A', 'Bm'],
    'teclado-5-1': ['E', 'F#m'], 'teclado-5-2': ['D7', 'G7'],
    'teclado-7-2': ['Dm'], 'teclado-7-3': ['E7'], 'teclado-7-4': ['B7'],
  },
};
/** Quando há mais de uma, estão na ordem de estudar: a pessoa recebe a primeira que ainda falta. */
const COMPASSO_DA_AULA: Partial<Record<InstrumentoEnsino, Record<string, string | string[]>>> = {
  teclado: { '6/8': 'teclado-3-4', '3/4': 'teclado-4-5' },
  violao: { '6/8': 'violao-3-4', '3/4': 'violao-4-6' },
  guitarra: { '6/8': 'guitarra-4-4', '3/4': 'guitarra-5-1' },
  baixo: { '6/8': 'baixo-3-4', '3/4': 'baixo-4-5' },
  bateria: { '6/8': ['bateria-3-4', 'bateria-4-6', 'bateria-7-1', 'bateria-7-2', 'bateria-7-3', 'bateria-7-4'], '3/4': 'bateria-4-5' },
};
const TOM_MENOR_DA_AULA: Partial<Record<InstrumentoEnsino, string>> = {
  teclado: 'teclado-7-1', violao: 'violao-7-1', guitarra: 'guitarra-7-1', baixo: 'baixo-7-1', voz: 'voz-4-2',
};
/** A partir daqui, colcheias no chimbal começam a correr. */
const BPM_CHIMBAL_PELA_METADE = 110;
const MAXIMO = 3;

/** "D4" e "Dsus" são Dsus4; "C9" é Cadd9 na cifra brasileira. */
const nomeNaAula = (texto: string) => texto.replace(/[()\s]/g, '').replace(/^([A-G][#b]?)(sus|4)$/, '$1sus4').replace(/^([A-G][#b]?)9$/, '$1add9');

function aulaDoAcorde(instrumento: InstrumentoEnsino, texto: string): string | null {
  if (instrumento === 'baixo') return /\/[A-G]/.test(texto) ? 'baixo-4-1' : null;
  const aulas = Object.entries(ACORDES_DA_AULA[instrumento] ?? {});
  const que = (nome: string) => aulas.find(([, acordes]) => acordes.includes(nome))?.[0] ?? null;
  const exata = que(nomeNaAula(texto));
  if (exata) return exata;
  const simples = simplificar(texto, instrumento);
  if (!simples) return null;
  // No violão, forma sem corda solta é pestana, seja qual for o acorde.
  const pestana = instrumento === 'violao' && !formaDe(simples.nome, simples.raiz, simples.menor).includes(0);
  return que(simples.nome) ?? (pestana ? 'violao-4-1' : null);
}

const juntar = (nomes: string[]) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]!);

export function aulasDaMusica(instrumento: InstrumentoEnsino, { tom, bpm, compasso, cifra }: Musica,
  pessoa: { nivel: number; concluidas: string[] }): Treino['aulas'] {
  const niveis = new Map(TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => [a.id, m.nivel] as const))));
  const falta = (aulaId: string) => niveis.get(aulaId)! >= pessoa.nivel && !pessoa.concluidas.includes(aulaId);
  const motivos = new Map<string, string>();
  const doCompasso = compasso && [COMPASSO_DA_AULA[instrumento]?.[compasso] ?? []].flat().find(falta);
  if (doCompasso) motivos.set(doCompasso, `Esta música é em ${compasso}.`);
  if (instrumento === 'bateria' && bpm && bpm >= BPM_CHIMBAL_PELA_METADE && (compasso ?? '4/4') === '4/4') motivos.set('bateria-4-1', `Esta música é rápida: ${bpm} BPM.`);

  const porAula = new Map<string, string[]>();
  for (const texto of new Set(cifra ?? [])) {
    const aula = aulaDoAcorde(instrumento, texto);
    if (aula) porAula.set(aula, [...(porAula.get(aula) ?? []), texto]);
  }
  for (const [aula, acordes] of [...porAula].sort(([a], [b]) => a.localeCompare(b))) motivos.set(aula, `Esta música tem ${juntar(acordes)}.`);

  // Por último: quem ainda não faz os acordes da música começa por eles.
  const doTomMenor = tom?.endsWith('m') && TOM_MENOR_DA_AULA[instrumento];
  if (doTomMenor) motivos.set(doTomMenor, `Esta música é em tom menor: ${tom}.`);

  return [...motivos]
    .filter(([aulaId]) => falta(aulaId))
    .slice(0, MAXIMO)
    .map(([aulaId, motivo]) => { const { titulo, minutos } = buscarAula(aulaId)!; return { aulaId, titulo, minutos, motivo }; });
}
