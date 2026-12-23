import { DIAS_LIXEIRA, type ItemLixeira, type ItemLixeiraMinisterio, type Restaurado, type RestauradoMinisterio } from '@mgb/contratos';
import { and, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import {
  cultos, equipes, escalas, escalasFixas, lixeiraCultos, lixeiraMinisterios, membros, ministerioMembros, ministerios, repertorios, roteiroMomentos, tarefasCulto, usuarios,
} from '../db/esquema/index.js';

type Linha<T extends { $inferSelect: unknown }> = T['$inferSelect'];
interface Guardado {
  culto: Linha<typeof cultos>;
  escalas: Linha<typeof escalas>[];
  tarefas: Linha<typeof tarefasCulto>[];
  roteiro: Linha<typeof roteiroMomentos>[];
  repertorioId: string | null;
}

const DIA = 86_400_000;
/** O JSON guarda datas como texto: volta cada campo de data para Date antes de inserir. */
const datas = <T extends Record<string, unknown>>(l: T, campos: string[]): T =>
  Object.fromEntries(Object.entries(l).map(([k, v]) => [k, campos.includes(k) && typeof v === 'string' ? new Date(v) : v])) as T;
const CARIMBOS = ['criadoEm', 'alteradoEm'];

/** Guarda o encontro (e o que sai junto com ele) antes de apagar. Chame antes do DELETE. */
export async function guardarNaLixeira(tx: Transacao, igrejaId: string, usuarioId: string, culto: Linha<typeof cultos>): Promise<void> {
  const [rep] = await tx.select({ id: repertorios.id }).from(repertorios).where(eq(repertorios.cultoId, culto.id));
  const dados: Guardado = {
    culto,
    escalas: await tx.select().from(escalas).where(eq(escalas.cultoId, culto.id)),
    tarefas: await tx.select().from(tarefasCulto).where(eq(tarefasCulto.cultoId, culto.id)),
    roteiro: await tx.select().from(roteiroMomentos).where(eq(roteiroMomentos.cultoId, culto.id)),
    repertorioId: rep?.id ?? null,
  };
  // O que passou do prazo some de vez.
  await tx.delete(lixeiraCultos).where(and(eq(lixeiraCultos.igrejaId, igrejaId), lt(lixeiraCultos.apagadoEm, new Date(Date.now() - DIAS_LIXEIRA * DIA))));
  await tx.insert(lixeiraCultos).values({ id: culto.id, igrejaId, apagadoPor: usuarioId, dados: dados as unknown as Record<string, unknown> })
    .onConflictDoUpdate({ target: lixeiraCultos.id, set: { dados: dados as unknown as Record<string, unknown>, apagadoEm: new Date(), apagadoPor: usuarioId } });
}

/** Encontros apagados nos últimos 30 dias, do mais recente ao mais antigo. Só a liderança vê (RLS). */
export async function listarLixeira(tx: Transacao, agora = new Date()): Promise<ItemLixeira[]> {
  const linhas = await tx.select({ id: lixeiraCultos.id, apagadoEm: lixeiraCultos.apagadoEm, dados: lixeiraCultos.dados, quem: usuarios.nome })
    .from(lixeiraCultos).leftJoin(usuarios, eq(usuarios.id, lixeiraCultos.apagadoPor))
    .where(gte(lixeiraCultos.apagadoEm, new Date(agora.getTime() - DIAS_LIXEIRA * DIA))).orderBy(desc(lixeiraCultos.apagadoEm)).limit(100);
  const ids = [...new Set(linhas.map((l) => (l.dados as unknown as Guardado).culto.ministerioId).filter((x): x is string => !!x))];
  const nomes = new Map(ids.length ? (await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios).where(inArray(ministerios.id, ids))).map((m) => [m.id, m.nome]) : []);
  return linhas.map((l) => {
    const d = l.dados as unknown as Guardado;
    return {
      id: l.id, data: new Date(d.culto.data).toISOString(), tipo: d.culto.tipo, titulo: d.culto.titulo,
      ministerio: d.culto.ministerioId ? nomes.get(d.culto.ministerioId) ?? null : null,
      escalados: new Set(d.escalas.map((e) => e.membroId ?? e.id)).size,
      apagadoEm: l.apagadoEm.toISOString(), apagadoPor: l.quem,
    };
  });
}

/**
 * Devolve o encontro com os mesmos ids: escala (de quem ainda é da igreja), tarefas, roteiro e o repertório,
 * se ele ainda existir sem encontro. Null se não estiver na lixeira (ou passou do prazo).
 */
export async function restaurarDaLixeira(tx: Transacao, id: string, agora = new Date()): Promise<(Omit<Restaurado, 'avisados'> & { encontro: { data: string; tipo: string; titulo: string | null } }) | null> {
  const [l] = await tx.select().from(lixeiraCultos)
    .where(and(eq(lixeiraCultos.id, id), gte(lixeiraCultos.apagadoEm, new Date(agora.getTime() - DIAS_LIXEIRA * DIA))));
  if (!l) return null;
  const d = l.dados as unknown as Guardado;
  const ministerio = d.culto.ministerioId
    ? (await tx.select({ id: ministerios.id }).from(ministerios).where(eq(ministerios.id, d.culto.ministerioId)))[0]?.id ?? null : null;
  await tx.insert(cultos).values({ ...datas(d.culto, ['data', ...CARIMBOS]), ministerioId: ministerio });
  const ids = [...new Set(d.escalas.map((e) => e.membroId).filter((x): x is string => !!x))];
  const ficaram = new Set(ids.length ? (await tx.select({ id: membros.id }).from(membros).where(inArray(membros.id, ids))).map((m) => m.id) : []);
  const voltam = d.escalas.filter((e) => !e.membroId || ficaram.has(e.membroId));
  if (voltam.length) await tx.insert(escalas).values(voltam.map((e) => datas(e, ['trocaPedidaEm', 'retornoPedidoEm', ...CARIMBOS])));
  if (d.tarefas.length) await tx.insert(tarefasCulto).values(d.tarefas.map((t) => datas(t, ['feitaEm', ...CARIMBOS])));
  if (d.roteiro.length) await tx.insert(roteiroMomentos).values(d.roteiro.map((r) => datas(r, CARIMBOS)));
  const repertorio = d.repertorioId
    ? (await tx.update(repertorios).set({ cultoId: id }).where(and(eq(repertorios.id, d.repertorioId), isNull(repertorios.cultoId))).returning({ id: repertorios.id })).length > 0
    : false;
  await tx.delete(lixeiraCultos).where(eq(lixeiraCultos.id, id));
  return {
    cultoId: id, escalas: voltam.length, semVolta: d.escalas.length - voltam.length, repertorio,
    encontro: { data: new Date(d.culto.data).toISOString(), tipo: d.culto.tipo, titulo: d.culto.titulo },
  };
}

// ---------- Ministérios ----------

interface GuardadoMinisterio {
  ministerio: Linha<typeof ministerios>;
  membros: Linha<typeof ministerioMembros>[];
  fixas: Linha<typeof escalasFixas>[];
  /** Linhas cruas (snake_case) para a função do banco devolver com jsonb_populate_recordset. */
  mensagens: Record<string, unknown>[];
  pedidos: Record<string, unknown>[];
  /** Ficaram sem ministério (ON DELETE SET NULL): voltam para ele se ainda estiverem sem. */
  cultoIds: string[];
  equipeIds: string[];
}

/** Guarda o ministério e o que sai junto com ele antes de apagar. Chame antes do DELETE. */
/** Devolve o nome do ministério, ou null se ele não existe. */
export async function guardarMinisterioNaLixeira(tx: Transacao, igrejaId: string, usuarioId: string, ministerioId: string): Promise<string | null> {
  const [m] = await tx.select().from(ministerios).where(eq(ministerios.id, ministerioId));
  if (!m) return null;
  const cruas = async (tabela: 'conversa_mensagens' | 'pedidos_ministerio') => {
    const { rows } = await tx.execute<{ j: Record<string, unknown>[] }>(
      sql`SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS j FROM ${sql.identifier(tabela)} t WHERE t.ministerio_id = ${ministerioId}`);
    return rows[0]?.j ?? [];
  };
  const dados: GuardadoMinisterio = {
    ministerio: m,
    membros: await tx.select().from(ministerioMembros).where(eq(ministerioMembros.ministerioId, ministerioId)),
    fixas: await tx.select().from(escalasFixas).where(eq(escalasFixas.ministerioId, ministerioId)),
    mensagens: await cruas('conversa_mensagens'),
    pedidos: await cruas('pedidos_ministerio'),
    cultoIds: (await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.ministerioId, ministerioId))).map((c) => c.id),
    equipeIds: (await tx.select({ id: equipes.id }).from(equipes).where(eq(equipes.ministerioId, ministerioId))).map((e) => e.id),
  };
  const json = dados as unknown as Record<string, unknown>;
  await tx.delete(lixeiraMinisterios).where(and(eq(lixeiraMinisterios.igrejaId, igrejaId), lt(lixeiraMinisterios.apagadoEm, new Date(Date.now() - DIAS_LIXEIRA * DIA))));
  await tx.insert(lixeiraMinisterios).values({ id: m.id, igrejaId, apagadoPor: usuarioId, dados: json })
    .onConflictDoUpdate({ target: lixeiraMinisterios.id, set: { dados: json, apagadoEm: new Date(), apagadoPor: usuarioId } });
  return m.nome;
}

/** Ministérios apagados nos últimos 30 dias. Só a liderança vê (RLS). */
export async function listarLixeiraMinisterios(tx: Transacao, agora = new Date()): Promise<ItemLixeiraMinisterio[]> {
  const linhas = await tx.select({ id: lixeiraMinisterios.id, apagadoEm: lixeiraMinisterios.apagadoEm, dados: lixeiraMinisterios.dados, quem: usuarios.nome })
    .from(lixeiraMinisterios).leftJoin(usuarios, eq(usuarios.id, lixeiraMinisterios.apagadoPor))
    .where(gte(lixeiraMinisterios.apagadoEm, new Date(agora.getTime() - DIAS_LIXEIRA * DIA))).orderBy(desc(lixeiraMinisterios.apagadoEm)).limit(50);
  return linhas.map((l) => {
    const d = l.dados as unknown as GuardadoMinisterio;
    return {
      id: l.id, nome: d.ministerio.nome, pessoas: d.membros.length,
      mensagens: d.mensagens.filter((x) => !x.apagada_em).length,
      apagadoEm: l.apagadoEm.toISOString(), apagadoPor: l.quem,
    };
  });
}

/** Devolve o ministério com os mesmos ids. Quem saiu da igreja não volta. Null se não estiver na lixeira. */
export async function restaurarMinisterioDaLixeira(tx: Transacao, id: string, agora = new Date()): Promise<(RestauradoMinisterio & { nome: string }) | null> {
  const [l] = await tx.select().from(lixeiraMinisterios)
    .where(and(eq(lixeiraMinisterios.id, id), gte(lixeiraMinisterios.apagadoEm, new Date(agora.getTime() - DIAS_LIXEIRA * DIA))));
  if (!l) return null;
  const d = l.dados as unknown as GuardadoMinisterio;
  const [existe] = await tx.select({ id: ministerios.id }).from(ministerios).where(eq(ministerios.id, id));
  if (existe) return null;
  await tx.insert(ministerios).values(datas(d.ministerio, CARIMBOS));
  const ids = [...new Set([...d.membros, ...d.fixas].map((x) => x.membroId))];
  const ainda = new Set(ids.length ? (await tx.select({ id: membros.id }).from(membros).where(inArray(membros.id, ids))).map((x) => x.id) : []);
  const voltam = d.membros.filter((x) => ainda.has(x.membroId));
  if (voltam.length) await tx.insert(ministerioMembros).values(voltam.map((x) => datas(x, CARIMBOS))).onConflictDoNothing();
  const fixas = d.fixas.filter((x) => ainda.has(x.membroId) && voltam.some((v) => v.membroId === x.membroId));
  if (fixas.length) await tx.insert(escalasFixas).values(fixas.map((x) => datas(x, CARIMBOS))).onConflictDoNothing();
  const { rows } = await tx.execute<{ n: number }>(
    sql`SELECT mgb_lixeira_devolver_conversa(${id}::uuid, ${JSON.stringify(d.mensagens)}::jsonb, ${JSON.stringify(d.pedidos)}::jsonb) AS n`);
  const religados = (d.cultoIds.length
    ? await tx.update(cultos).set({ ministerioId: id }).where(and(inArray(cultos.id, d.cultoIds), isNull(cultos.ministerioId))).returning({ id: cultos.id })
    : []).length;
  if (d.equipeIds.length) await tx.update(equipes).set({ ministerioId: id }).where(and(inArray(equipes.id, d.equipeIds), isNull(equipes.ministerioId)));
  await tx.delete(lixeiraMinisterios).where(eq(lixeiraMinisterios.id, id));
  return {
    ministerioId: id, nome: d.ministerio.nome, pessoas: voltam.length, semVolta: d.membros.length - voltam.length,
    mensagens: Number(rows[0]?.n ?? 0), encontros: religados,
  };
}

/** Frases do que sai da lixeira de vez nos próximos `dias` (para o resumo semanal). */
export function lixeiraVencendo(
  itens: Pick<ItemLixeira, 'tipo' | 'titulo' | 'data' | 'apagadoEm'>[],
  ministerios: Pick<ItemLixeiraMinisterio, 'nome' | 'apagadoEm'>[],
  agora: Date, dias = 7,
): string[] {
  const restam = (apagadoEm: string) => Math.ceil((new Date(apagadoEm).getTime() + DIAS_LIXEIRA * DIA - agora.getTime()) / DIA);
  const quando = (n: number) => (n <= 1 ? 'some amanhã' : `some em ${n} dias`);
  const NOME = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' } as const;
  const linhas: { n: number; frase: string }[] = [];
  for (const i of itens) {
    const n = restam(i.apagadoEm);
    if (n > dias || n <= 0) continue;
    const dia = new Date(i.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
    linhas.push({ n, frase: `${i.titulo ? `“${i.titulo}”` : NOME[i.tipo]} de ${dia} ${quando(n)}` });
  }
  for (const m of ministerios) {
    const n = restam(m.apagadoEm);
    if (n > dias || n <= 0) continue;
    linhas.push({ n, frase: `Ministério ${m.nome} ${quando(n)}` });
  }
  return linhas.sort((a, b) => a.n - b.n).map((l) => l.frase);
}
