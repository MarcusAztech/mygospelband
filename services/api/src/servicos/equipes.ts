import type { Equipe } from '@mgb/contratos';
import { asc, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { equipes, membros, usuarios } from '../db/esquema/index.js';

/** Equipes da igreja com nome e avatar de cada um. Quem saiu da igreja não aparece. */
export async function listarEquipes(tx: Transacao, igrejaId: string): Promise<Equipe[]> {
  const lista = await tx.select().from(equipes).where(eq(equipes.igrejaId, igrejaId)).orderBy(asc(equipes.nome));
  if (lista.length === 0) return [];
  const pessoas = new Map((await tx.select({ id: membros.id, nome: usuarios.nome, avatar: usuarios.avatar })
    .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(eq(membros.igrejaId, igrejaId)))
    .map((p) => [p.id, p]));
  return lista.map((e) => ({
    id: e.id, nome: e.nome, ministerioId: e.ministerioId,
    itens: e.itens.flatMap((i) => {
      const p = pessoas.get(i.membroId);
      return p ? [{ membroId: i.membroId, nome: p.nome, avatar: p.avatar, funcao: i.funcao }] : [];
    }),
  }));
}
