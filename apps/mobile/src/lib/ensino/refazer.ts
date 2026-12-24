import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR } from '@mgb/contratos';
import { notaQueVale, type Avaliado } from './confianca';

/** Os exercícios da aula que ficaram abaixo do mínimo. Vazio quando foram todos: aí é a aula inteira de novo. */
export function exerciciosFracos(notas: (Avaliado | null)[], total: number): number[] {
  const fracos = Array.from({ length: total }, (_, i) => i).filter((i) => (notaQueVale(notas[i] ?? null) ?? 0) < NOTA_PARA_CONCLUIR);
  return fracos.length < total ? fracos : [];
}

export function tituloDeRefazer(fracos: number[]): string {
  const nomes = fracos.map((i) => i + 1);
  return nomes.length === 1 ? tr('Refazer só o exercício {0}', nomes[0]) : tr('Refazer só os exercícios {0} e {1}', nomes.slice(0, -1).join(', '), nomes.at(-1));
}

/** Para onde ir depois deste exercício. `total` é o resultado. */
export const etapaSeguinte = (etapa: number, total: number, refazendo: number[] | null): number =>
  (refazendo ? refazendo[refazendo.indexOf(etapa) + 1] ?? total : etapa + 1);
