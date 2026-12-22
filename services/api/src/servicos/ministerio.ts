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
export async function listarCultos(
  tx: Transacao, de: Date, ate: Date,
  opcoes: { ministerioId?: string; verContato?: boolean } = {},
): Promise<Culto[]> {
  const lista = await tx.select().from(cultos)
    .where(and(gte(cultos.data, de), lte(cultos.data, ate),
      opcoes.ministerioId ? eq(cultos.ministerioId, opcoes.ministerioId) : undefined))
    .orderBy(asc(cultos.data));
  if (lista.length === 0) return [];
  const ids = lista.map((c) => c.id);

  // Convidado de fora não tem membro: por isso left join.
  const linhasEscala = await tx.select({
    id: escalas.id, cultoId: escalas.cultoId, membroId: escalas.membroId, usuarioId: membros.usuarioId,
    nomeMembro: usuarios.nome, avatar: usuarios.avatar, convidadoNome: escalas.convidadoNome,
    convidadoContato: escalas.convidadoContato, funcao: escalas.funcao, tom: escalas.tom,
    confirmacao: escalas.confirmacao, dataCulto: cultos.data, trocaPedidaEm: escalas.trocaPedidaEm, trocaRecado: escalas.trocaRecado,
  })
    .from(escalas)
    .leftJoin(membros, eq(membros.id, escalas.membroId))
    .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(inArray(escalas.cultoId, ids))
    .orderBy(asc(escalas.criadoEm));
  const escala = linhasEscala.map(({ nomeMembro, convidadoNome, convidadoContato, trocaPedidaEm, trocaRecado, ...e }) => ({
    ...e,
    troca: trocaPedidaEm ? { pedidaEm: trocaPedidaEm.toISOString(), recado: trocaRecado } : null,
    nome: nomeMembro ?? convidadoNome ?? 'Convidado',
    convidado: !e.membroId,
    contato: opcoes.verContato ? convidadoContato : null,
  }));

  const membrosEscalados = [...new Set(escala.flatMap((e) => (e.membroId ? [e.membroId] : [])))];
  const indisp = membrosEscalados.length === 0 ? [] : await tx.select().from(indisponibilidades)
    .where(inArray(indisponibilidades.membroId, membrosEscalados));
  const estaIndisponivel = (membroId: string | null, data: Date) =>
    !!membroId && indisp.some((i) => i.membroId === membroId && i.inicio <= data && data <= i.fim);

  const itens = await itensPorCulto(tx, ids);

  return lista.map((c) => ({
    id: c.id,
    data: c.data.toISOString(),
    local: c.local,
    tipo: c.tipo,
    titulo: c.titulo,
    ministerioId: c.ministerioId,
    escala: escala.filter((e) => e.cultoId === c.id).map(({ cultoId: _c, dataCulto, ...e }) => ({
      ...e, indisponivel: estaIndisponivel(e.membroId, dataCulto),
    })),
    repertorio: itens.get(c.id) ?? [],
  }));
}
