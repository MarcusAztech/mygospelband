import type { Ministerio, NivelMinisterio, Vaga } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, min } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, membros, ministerioMembros, ministerios, usuarios } from '../db/esquema/index.js';

/**
 * Ministérios da igreja com quem participa (avatar e instrumentos) e o próximo culto marcado.
 * Roda dentro de comContexto com a igreja definida. Usado pela rota REST e pelo MCP.
 */
export async function listarMinisterios(tx: Transacao, apenasId?: string): Promise<Ministerio[]> {
  const lista = await tx.select().from(ministerios)
    .where(apenasId ? eq(ministerios.id, apenasId) : undefined)
    .orderBy(asc(ministerios.nome));
  if (lista.length === 0) return [];
  const ids = lista.map((m) => m.id);

  const participantes = await tx.select({
    ministerioId: ministerioMembros.ministerioId, membroId: ministerioMembros.membroId, usuarioId: membros.usuarioId,
    nome: usuarios.nome, avatar: usuarios.avatar, instrumentos: ministerioMembros.instrumentos, desde: ministerioMembros.criadoEm,
  })
    .from(ministerioMembros)
    .innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(inArray(ministerioMembros.ministerioId, ids))
    .orderBy(asc(usuarios.nome));

  const proximos = await tx.select({ ministerioId: cultos.ministerioId, data: min(cultos.data) })
    .from(cultos)
    .where(and(inArray(cultos.ministerioId, ids), gte(cultos.data, new Date(Date.now() - 6 * 3_600_000))))
    .groupBy(cultos.ministerioId);

  return lista.map((m) => ({
    id: m.id,
    nome: m.nome,
    descricao: m.descricao,
    local: m.local,
    encontros: m.encontros,
    tipoBanda: m.tipoBanda,
    nivel: m.nivel as NivelMinisterio | null,
    cor: m.cor,
    liderId: m.liderId,
    vagas: (m.vagas as Vaga[] | null) ?? null,
    tarefas: m.tarefas ?? null,
    boasVindas: m.boasVindas ?? null,
    links: m.links ?? null,
    membros: participantes.filter((p) => p.ministerioId === m.id).map(({ ministerioId: _m, desde, ...p }) => ({ ...p, desde: desde.toISOString() })),
    proximoCulto: ((d) => (d ? new Date(d).toISOString() : null))(proximos.find((p) => p.ministerioId === m.id)?.data),
  }));
}
