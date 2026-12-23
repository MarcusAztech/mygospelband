import { NOTA_PARA_CONCLUIR, type ProgressoAula } from '@mgb/contratos';

/** Antes de começar: o que a pessoa já fez nesta aula. Nulo na primeira vez. */
export function jaFezEstaAula(p: ProgressoAula | undefined): string | null {
  if (!p) return null;
  const vezes = p.tentativas === 1 ? `uma vez, com nota ${p.melhorNota}.` : `${p.tentativas} vezes. A melhor nota foi ${p.melhorNota}.`;
  return `Você já fez esta aula ${vezes}${p.concluida ? '' : ` Falta chegar a ${NOTA_PARA_CONCLUIR}.`}`;
}

/** No resultado: a nota de agora diante da melhor de antes. Nulo na primeira vez. */
export function comparaComMelhor(antes: number | undefined, agora: number): string | null {
  if (antes === undefined) return null;
  if (agora > antes) return `Sua melhor nota aqui era ${antes}. Subiu ${agora - antes}.`;
  return agora === antes ? 'Igual à sua melhor nota aqui.' : `Sua melhor nota aqui continua ${antes}.`;
}
