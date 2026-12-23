import { DIAS_LIXEIRA, type ItemLixeira, type Restaurado } from '@mgb/contratos';
import { and, desc, eq, gte, inArray, isNull, lt } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, lixeiraCultos, membros, ministerios, repertorios, roteiroMomentos, tarefasCulto, usuarios } from '../db/esquema/index.js';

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
