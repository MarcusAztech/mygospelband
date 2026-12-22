import { marcosDeMinisterio, type MarcoMinisterio } from '@mgb/contratos';
import { and, eq, isNotNull, lte, ne, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, ministerios, usuarios } from '../db/esquema/index.js';

/** Quem completa ano(s) de ministério nos próximos `dias`. Conta a primeira escala publicada que já passou, sem recusa e sem ser aprendiz. */
export async function listarMarcos(tx: Transacao, agora: Date, dias: number): Promise<MarcoMinisterio[]> {
  const linhas = await tx.select({
    usuarioId: usuarios.id, nome: usuarios.nome, avatar: usuarios.avatar, ministerioId: ministerios.id, ministerio: ministerios.nome,
    desde: sql<string>`(extract(epoch FROM min(${cultos.data}))*1000)::bigint::text`,
  })
    .from(escalas)
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .innerJoin(ministerios, eq(ministerios.id, cultos.ministerioId))
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(isNotNull(escalas.membroId), eq(escalas.rascunho, false), eq(escalas.aprendiz, false),
      ne(escalas.confirmacao, 'recusado'), lte(cultos.data, agora)))
    .groupBy(usuarios.id, usuarios.nome, usuarios.avatar, ministerios.id, ministerios.nome);
  return marcosDeMinisterio(linhas.map((l) => ({ ...l, desde: new Date(Number(l.desde)) })), agora, dias);
}
