import type { Culto } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import {
  cultos, escalas, membros, ministerioMembros, usuarios,
} from '../db/esquema/index.js';
import { cultosEmRascunho } from './rascunho.js';
import { lugarFixoNaEscala } from './escala-fixa.js';
import { itensPorCulto } from './repertorios.js';
import { indisponivelEm, mesDe } from '@mgb/contratos';
import { encontrosPorMes, limitesDosMembros, passouDoLimite } from './limite.js';
import { marcacoesDosMembros } from './indisponivel.js';
import { encontroQueChoca, encontrosPerto } from './choques.js';
import { fraseDoChoque, fraseSemJunto } from '@mgb/contratos';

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
    presente: escalas.presente, rascunho: escalas.rascunho, aprendiz: escalas.aprendiz, chegouEmD: escalas.chegouEm,
  })
    .from(escalas)
    .leftJoin(membros, eq(membros.id, escalas.membroId))
    .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(inArray(escalas.cultoId, ids))
    .orderBy(asc(escalas.criadoEm));
  const escala = linhasEscala.map(({ nomeMembro, convidadoNome, convidadoContato, trocaPedidaEm, trocaRecado, chegouEmD, ...e }) => ({
    ...e,
    chegouEm: chegouEmD ? chegouEmD.toISOString() : null,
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

  const semJunto = await juntosFora(tx, lista, escala);
  const fixo = await lugarFixoNaEscala(tx, [...new Set(lista.flatMap((c) => (c.ministerioId ? [c.ministerioId] : [])))]);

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
      semJunto: e.membroId && e.confirmacao !== 'recusado' ? semJunto(c.id, e.membroId) : null,
      fixo: e.aprendiz ? null : fixo(c.ministerioId, e.membroId, e.funcao, dataCulto),
    })),
    repertorio: itens.get(c.id) ?? [],
  }));
}

/**
 * "Vamos juntos" que ficou separado: para cada pessoa escalada (sem recusa), quem ela costuma levar junto
 * (nos dois sentidos) e não está no encontro, desde que possa ir (não marcou que não pode) e, em encontro
 * de ministério, participe dele. Devolve uma função (cultoId, membroId) → frase ou null.
 */
async function juntosFora(
  tx: Transacao,
  lista: { id: string; data: Date; ministerioId: string | null }[],
  escala: { cultoId: string; membroId: string | null; confirmacao: string }[],
): Promise<(cultoId: string, membroId: string) => string | null> {
  const nada = () => null;
  const pares = await tx.select({ membroId: membros.id, juntoCom: membros.juntoCom }).from(membros)
    .where(sql`cardinality(${membros.juntoCom}) > 0`);
  if (pares.length === 0) return nada;
  const junto = new Map<string, Set<string>>();
  const ligar = (a: string, b: string) => { if (!junto.has(a)) junto.set(a, new Set()); junto.get(a)!.add(b); };
  for (const p of pares) for (const o of p.juntoCom) { ligar(p.membroId, o); ligar(o, p.membroId); }
  const escalados = new Set(escala.flatMap((e) => (e.membroId && e.confirmacao !== 'recusado' ? [e.membroId] : [])));
  const parceiros = [...new Set([...escalados].flatMap((m) => [...(junto.get(m) ?? [])]))];
  if (parceiros.length === 0) return nada;

  const nomes = new Map((await tx.select({ id: membros.id, nome: usuarios.nome }).from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(inArray(membros.id, parceiros)))
    .map((l) => [l.id, l.nome ?? 'Alguém']));
  const ministerioIds = [...new Set(lista.flatMap((c) => (c.ministerioId ? [c.ministerioId] : [])))];
  const doMinisterio = new Set(ministerioIds.length === 0 ? [] : (await tx.select({ m: ministerioMembros.ministerioId, id: ministerioMembros.membroId })
    .from(ministerioMembros).where(and(inArray(ministerioMembros.ministerioId, ministerioIds), inArray(ministerioMembros.membroId, parceiros))))
    .map((l) => `${l.m}|${l.id}`));
  const indisp = await marcacoesDosMembros(tx, parceiros);
  const porCulto = new Map(lista.map((c) => [c.id, c]));
  const noCulto = new Map<string, Set<string>>();
  for (const e of escala) {
    if (!e.membroId || e.confirmacao === 'recusado') continue;
    if (!noCulto.has(e.cultoId)) noCulto.set(e.cultoId, new Set());
    noCulto.get(e.cultoId)!.add(e.membroId);
  }
  return (cultoId, membroId) => {
    const c = porCulto.get(cultoId);
    if (!c) return null;
    const presentes = noCulto.get(cultoId) ?? new Set<string>();
    const fora = [...(junto.get(membroId) ?? [])].filter((o) => nomes.has(o) && !presentes.has(o)
      && (!c.ministerioId || doMinisterio.has(`${c.ministerioId}|${o}`))
      && !indisp.some((i) => i.membroId === o && indisponivelEm(i, c.data)));
    return fraseSemJunto(fora.map((o) => nomes.get(o)!));
  };
}
