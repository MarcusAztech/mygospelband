import type { Caderno } from '@mgb/contratos';
import { and, desc, eq, sql } from 'drizzle-orm';
import { buscarAula, TRILHAS } from '../conteudo/trilhas.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { anotacoesAula } from '../db/esquema/index.js';

const INSTRUMENTO = new Map(TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => [a.id, t.instrumento] as const))));

/** As anotações da pessoa nas aulas. A de uma aula que saiu do conteúdo fica guardada, mas não aparece. */
export async function verCaderno(banco: Banco, usuarioId: string): Promise<Caderno> {
  const linhas = await comContexto(banco, { usuarioId }, (tx) => tx.select({ aulaId: anotacoesAula.aulaId, texto: anotacoesAula.texto }).from(anotacoesAula)
    .where(eq(anotacoesAula.usuarioId, usuarioId)).orderBy(desc(anotacoesAula.alteradoEm)));
  return { itens: linhas.flatMap(({ aulaId, texto }) => {
    const [aula, instrumento] = [buscarAula(aulaId), INSTRUMENTO.get(aulaId)];
    return aula && instrumento ? [{ aulaId, titulo: aula.titulo, instrumento, texto }] : [];
  }) };
}

/** Uma por pessoa em cada aula. Texto vazio apaga. */
export const anotarNaAula = (banco: Banco, usuarioId: string, aulaId: string, texto: string) => comContexto(banco, { usuarioId }, async (tx) => {
  if (!texto) await tx.delete(anotacoesAula).where(and(eq(anotacoesAula.usuarioId, usuarioId), eq(anotacoesAula.aulaId, aulaId)));
  else await tx.insert(anotacoesAula).values({ usuarioId, aulaId, texto }).onConflictDoUpdate({ target: [anotacoesAula.usuarioId, anotacoesAula.aulaId], set: { texto: sql`excluded.texto` } });
});
