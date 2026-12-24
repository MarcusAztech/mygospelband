import { tr } from '@/lib/idioma';
import { NOTA_FIRME, type Exercicio, type PraticaLivre } from '@mgb/contratos';

/** O treino rápido que ajuda em cada exercício sem andamento, e o que escapou nele. */
const SEM_TEMPO: Partial<Record<Exercicio['tipo'], { tipo: PraticaLivre; escapou: string }>> = {
  cifras: { tipo: 'trocas', escapou: tr('foram os acordes') },
  progressao: { tipo: 'inversoes', escapou: tr('foram os acordes') },
  cordas: { tipo: 'decorar', escapou: tr('foram as notas') },
  cantar: { tipo: 'numeros', escapou: tr('foram as notas') },
};
const DE_TEMPO: { tipo: PraticaLivre; escapou: string } = { tipo: 'pulso', escapou: 'foi o tempo' };

/** Por qual treino rápido começar, pelo exercício de pior nota. Nulo quando tudo está firme ou o treino certo não serve à música. */
export function rapidoDoErro({ exercicios, rapidos }: { exercicios: Exercicio[]; rapidos: readonly PraticaLivre[] }, notas: (number | null)[]): { tipo: PraticaLivre; motivo: string } | null {
  const [pior] = exercicios.map((ex, i) => ({ ex, nota: notas[i] ?? 0 })).sort((a, b) => a.nota - b.nota);
  if (!pior || pior.nota >= NOTA_FIRME) return null;
  const ajuda = 'bpm' in pior.ex ? DE_TEMPO : SEM_TEMPO[pior.ex.tipo];
  return ajuda && rapidos.includes(ajuda.tipo) ? { tipo: ajuda.tipo, motivo: tr('O que mais escapou {0}. Comece por este.', ajuda.escapou) } : null;
}
