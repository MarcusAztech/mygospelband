import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR, type AulaAberta, type Modulo, type ProgressoAula, type RevisaoRapida, type Trilha } from '@mgb/contratos';

/** Fechar o módulo: um exercício de cada aula dele, em seguida. */

export const moduloDaAula = (trilhas: Trilha[], aulaId: string): Modulo | null =>
  trilhas.flatMap((t) => t.modulos).find((m) => m.aulas.some((a) => a.id === aulaId)) ?? null;

/** `agora` é a aula que acabou de passar: o progresso pode ainda não ter chegado com ela. */
export function faltaNoModulo({ aulas }: Pick<Modulo, 'aulas'>, progresso: Pick<ProgressoAula, 'aulaId' | 'concluida'>[], agora?: string): Modulo['aulas'] {
  const feitas = new Set([...progresso.filter((p) => p.concluida).map((p) => p.aulaId), agora]);
  return aulas.filter((a) => !feitas.has(a.id));
}

/** O último exercício de cada aula, que junta o que veio antes. Afinar não entra, como na revisão. */
export const itensDoModulo = (aulas: AulaAberta[]): RevisaoRapida['itens'] => aulas.flatMap(({ id, titulo, exercicios }) => {
  const exercicio = exercicios.findLast((e) => e.tipo !== 'afinar');
  return exercicio ? [{ aulaId: id, titulo, exercicio }] : [];
});

/** Exercício sem nota conta como zero, como na aula. */
export function resultadoDoModulo<T>(itens: T[], notas: (number | null)[]): { frase: string; voltam: T[] } {
  const voltam = itens.filter((_, i) => (notas[i] ?? 0) < NOTA_PARA_CONCLUIR);
  const firmes = itens.length - voltam.length;
  if (!voltam.length) return { voltam, frase: tr('O módulo inteiro está na mão. Pode seguir sem medo.') };
  if (!firmes) return { voltam, frase: tr('Tudo junto é mais difícil mesmo. As aulas voltam amanhã no seu treino, uma por vez.') };
  return { voltam, frase: tr('{0} de {1} na mão. O que escapou volta amanhã no seu treino.', firmes, itens.length) };
}
