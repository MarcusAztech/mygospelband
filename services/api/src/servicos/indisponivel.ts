import { indisponivelEm, type Indisponibilidade } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, or, type SQL } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { indisponibilidades, membros } from '../db/esquema/index.js';

/**
 * Quem marcou que não pode na data: período comum ou dia fixo ("todo 1º domingo").
 * O banco separa os candidatos; a regra do dia fixo é conferida aqui, com a mesma conta do app.
 */
export async function indisponiveisEm(tx: Transacao, data: Date, membroIds?: string[]): Promise<Set<string>> {
  if (membroIds && membroIds.length === 0) return new Set();
  const filtros: SQL[] = [or(
    and(isNull(indisponibilidades.recorrencia), lte(indisponibilidades.inicio, data), gte(indisponibilidades.fim, data)),
    and(isNotNull(indisponibilidades.recorrencia), lte(indisponibilidades.inicio, new Date(data.getTime() + 86_400_000))),
  )!];
  if (membroIds) filtros.push(inArray(indisponibilidades.membroId, membroIds));
  const linhas = await tx.select().from(indisponibilidades).where(and(...filtros));
  return new Set(linhas.filter((l) => indisponivelEm(l, data)).map((l) => l.membroId));
}

/** Todas as marcações (comuns e fixas) dos membros, para conferir várias datas de uma vez. */
export async function marcacoesDosMembros(tx: Transacao, membroIds: string[]) {
  if (membroIds.length === 0) return [];
  return tx.select().from(indisponibilidades).where(inArray(indisponibilidades.membroId, membroIds));
}

/** As marcações da própria pessoa nesta igreja (tela "Dias em que não posso tocar" e MCP). */
export async function minhasIndisponibilidades(tx: Transacao, igrejaId: string, usuarioId: string, membroId?: string): Promise<Indisponibilidade[]> {
  const [m] = await tx.select({ id: membros.id }).from(membros)
    .where(and(eq(membros.igrejaId, igrejaId), membroId ? eq(membros.id, membroId) : eq(membros.usuarioId, usuarioId)));
  if (!m) return [];
  const linhas = await tx.select().from(indisponibilidades).where(eq(indisponibilidades.membroId, m.id))
    .orderBy(asc(indisponibilidades.inicio));
  return linhas.map((i) => ({ id: i.id, inicio: i.inicio.toISOString(), fim: i.fim.toISOString(), recorrencia: i.recorrencia }));
}
