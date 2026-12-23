import type { InstrumentoEnsino } from '@mgb/contratos';

/** O que a pessoa estuda vem antes dos treinos e das ferramentas; as trilhas dos outros instrumentos ficam no fim. */
export function trilhasNaEscola<T extends { instrumento: InstrumentoEnsino }>(trilhas: T[], meus: InstrumentoEnsino[]): { noComeco: T[]; noFim: T[] } {
  const minhas = trilhas.filter((t) => meus.includes(t.instrumento));
  if (!minhas.length) return { noComeco: trilhas, noFim: [] };
  return { noComeco: minhas, noFim: trilhas.filter((t) => !meus.includes(t.instrumento)) };
}

/** O módulo da próxima aula. Quando ela abre um módulo, o que acabou de ser feito vem junto, para a pessoa poder fechá-lo. */
export function modulosAVista<M extends { aulas: { id: string }[] }>(modulos: M[], proximaId: string | undefined, feitas: Set<string>): M[] {
  const agora = modulos.findIndex((m) => m.aulas.some((a) => a.id === proximaId));
  if (agora < 0) return modulos.slice(-1);
  const comecando = !modulos[agora]!.aulas.some((a) => feitas.has(a.id));
  const acabouOAnterior = agora > 0 && modulos[agora - 1]!.aulas.every((a) => feitas.has(a.id));
  return modulos.slice(comecando && acabouOAnterior ? agora - 1 : agora, agora + 1);
}
