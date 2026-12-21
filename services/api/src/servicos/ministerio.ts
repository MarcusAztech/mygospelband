import type { Culto } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import {
  cultos, escalas, indisponibilidades, membros, usuarios,
} from '../db/esquema/index.js';
import { itensPorCulto } from './repertorios.js';

/**
 * Cultos da igreja no período, com escala e repertório. Usado pela rota REST e pelo MCP.
 * Precisa rodar dentro de comContexto com a igreja definida (o RLS filtra o resto).
 */
export async function listarCultos(tx: Transacao, de: Date, ate: Date): Promise<Culto[]> {
  const lista = await tx.select().from(cultos)
    .where(and(gte(cultos.data, de), lte(cultos.data, ate)))
    .orderBy(asc(cultos.data));
  if (lista.length === 0) return [];
  const ids = lista.map((c) => c.id);

  const escala = await tx.select({
    id: escalas.id, cultoId: escalas.cultoId, membroId: escalas.membroId, usuarioId: membros.usuarioId,
    nome: usuarios.nome, funcao: escalas.funcao, tom: escalas.tom, confirmacao: escalas.confirmacao,
    dataCulto: cultos.data,
  })
    .from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(inArray(escalas.cultoId, ids))
    .orderBy(asc(escalas.criadoEm));

  const membrosEscalados = [...new Set(escala.map((e) => e.membroId))];
  const indisp = membrosEscalados.length === 0 ? [] : await tx.select().from(indisponibilidades)
    .where(inArray(indisponibilidades.membroId, membrosEscalados));
  const estaIndisponivel = (membroId: string, data: Date) =>
    indisp.some((i) => i.membroId === membroId && i.inicio <= data && data <= i.fim);

  const itens = await itensPorCulto(tx, ids);

  return lista.map((c) => ({
    id: c.id,
    data: c.data.toISOString(),
    local: c.local,
    escala: escala.filter((e) => e.cultoId === c.id).map(({ cultoId: _c, dataCulto, ...e }) => ({
      ...e, indisponivel: estaIndisponivel(e.membroId, dataCulto),
    })),
    repertorio: itens.get(c.id) ?? [],
  }));
}
