import type { Culto } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import {
  cultos, escalas, membros, usuarios,
} from '../db/esquema/index.js';
import { cultosEmRascunho } from './rascunho.js';
import { itensPorCulto } from './repertorios.js';
import { indisponivelEm, mesDe } from '@mgb/contratos';
import { encontrosPorMes, limitesDosMembros, passouDoLimite } from './limite.js';
import { marcacoesDosMembros } from './indisponivel.js';
import { encontroQueChoca, encontrosPerto } from './choques.js';
import { fraseDoChoque } from '@mgb/contratos';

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
    presente: escalas.presente, rascunho: escalas.rascunho, aprendiz: escalas.aprendiz,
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
  const indisp = await marcacoesDosMembros(tx, membrosEscalados);
  const estaIndisponivel = (membroId: string | null, data: Date) =>
    !!membroId && indisp.some((i) => i.membroId === membroId && indisponivelEm(i, data));

  const limites = await limitesDosMembros(tx, membrosEscalados);
  const noMes = await encontrosPorMes(tx, [...limites.keys()], lista.map((c) => mesDe(c.data)));
  const passou = (membroId: string | null, data: Date, confirmacao: string) => !!membroId && confirmacao !== 'recusado'
    && passouDoLimite(limites.get(membroId), noMes.get(membroId)?.get(mesDe(data)), data);

  const perto = await encontrosPerto(tx, membrosEscalados, lista.map((c) => c.data));
  const choque = (membroId: string | null, cultoId: string, data: Date, confirmacao: string) => {
    if (!membroId || confirmacao === 'recusado') return null;
    const outro = encontroQueChoca(perto.get(membroId) ?? [], cultoId, data);
    return outro ? fraseDoChoque(outro) : null;
  };

  const itens = await itensPorCulto(tx, ids);
  const emRascunho = await cultosEmRascunho(tx, ids);

  return lista.map((c) => ({
    id: c.id,
    data: c.data.toISOString(),
    local: c.local,
    tipo: c.tipo,
    titulo: c.titulo,
    ministerioId: c.ministerioId,
    chegadaMin: c.chegadaMin,
    observacao: c.observacao,
    escalaEmRascunho: emRascunho.has(c.id),
    escala: escala.filter((e) => e.cultoId === c.id).map(({ cultoId: _c, dataCulto, ...e }) => ({
      ...e, indisponivel: estaIndisponivel(e.membroId, dataCulto), passouDoLimite: passou(e.membroId, dataCulto, e.confirmacao),
      choque: choque(e.membroId, c.id, dataCulto, e.confirmacao),
    })),
    repertorio: itens.get(c.id) ?? [],
  }));
}
