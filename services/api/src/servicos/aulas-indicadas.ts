import { MAX_AULAS_INDICADAS, type AulaIndicada, type AulasDaIgreja, type IndicacaoEmGrupo, type IndicarAula, type IndicarEmGrupo, type MinhasAulasIndicadas } from '@mgb/contratos';
import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { TRILHAS } from '../conteudo/trilhas.js';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { aulasIndicadas, membros, usuarios } from '../db/esquema/index.js';
import { auditar } from './auditoria.js';
import { buscarEu } from './consultas.js';

const AULAS = new Map(TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => [a.id, { titulo: a.titulo, instrumento: t.instrumento }] as const))));

/** As aulas indicadas a uma pessoa nesta igreja: as abertas primeiro, da mais antiga para a mais nova. Roda dentro de comContexto. */
export async function indicadasDoMembro(tx: Transacao, de: { membroId: string } | { usuarioId: string; soAbertas: true }): Promise<AulaIndicada[]> {
  const linhas = await tx.select({
    id: aulasIndicadas.id, aulaId: aulasIndicadas.aulaId, recado: aulasIndicadas.recado, indicadaPor: usuarios.nome,
    criadoEm: aulasIndicadas.criadoEm, feitaEm: aulasIndicadas.feitaEm,
  }).from(aulasIndicadas).innerJoin(membros, eq(membros.id, aulasIndicadas.membroId)).leftJoin(usuarios, eq(usuarios.id, aulasIndicadas.indicadaPor))
    .where('membroId' in de ? eq(aulasIndicadas.membroId, de.membroId) : and(eq(membros.usuarioId, de.usuarioId), isNull(aulasIndicadas.feitaEm)))
    .orderBy(sql`${aulasIndicadas.feitaEm} desc nulls first`, asc(aulasIndicadas.criadoEm)).limit(30);
  // Aula que saiu do conteúdo não aparece mais.
  return linhas.flatMap((l) => {
    const aula = AULAS.get(l.aulaId);
    return aula ? [{ ...l, ...aula, criadoEm: l.criadoEm.toISOString(), feitaEm: l.feitaEm?.toISOString() ?? null }] : [];
  });
}

export async function minhasAulasIndicadas(banco: Banco, usuarioId: string): Promise<MinhasAulasIndicadas> {
  const { igrejas } = await buscarEu(banco, usuarioId);
  const itens: MinhasAulasIndicadas['itens'] = [];
  for (const { id: igrejaId, nome } of igrejas) {
    const dela = await comContexto(banco, { usuarioId, igrejaId }, (tx) => indicadasDoMembro(tx, { usuarioId, soAbertas: true }));
    itens.push(...dela.map((i) => ({ ...i, igreja: nome })));
  }
  return { itens };
}

/** Devolve também de quem é a conta, para o aviso no celular. */
export async function indicarAula(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, membroId: string, { aulaId, recado }: IndicarAula):
  Promise<{ indicada: AulaIndicada; para: string } | 'sem_membro' | 'sem_aula' | 'ja_indicada' | 'demais'> {
  const [membro] = await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(and(eq(membros.id, membroId), eq(membros.igrejaId, ctx.igrejaId)));
  if (!membro) return 'sem_membro';
  const aula = AULAS.get(aulaId);
  if (!aula) return 'sem_aula';
  const abertas = await tx.select({ aulaId: aulasIndicadas.aulaId }).from(aulasIndicadas).where(and(eq(aulasIndicadas.membroId, membroId), isNull(aulasIndicadas.feitaEm)));
  if (abertas.some((a) => a.aulaId === aulaId)) return 'ja_indicada';
  if (abertas.length >= MAX_AULAS_INDICADAS) return 'demais';
  const [nova] = await tx.insert(aulasIndicadas).values({ igrejaId: ctx.igrejaId, membroId, indicadaPor: ctx.usuarioId, aulaId, recado: recado || null })
    .onConflictDoNothing().returning({ id: aulasIndicadas.id });
  if (!nova) return 'ja_indicada';
  await auditar(tx, ctx, 'criar', 'aulas_indicadas', nova.id, { membroId, titulo: aula.titulo });
  return { indicada: (await indicadasDoMembro(tx, { membroId })).find((i) => i.id === nova.id)!, para: membro.usuarioId };
}

/** A mesma aula para várias pessoas. Se alguma não é da igreja, nada é gravado. `avisar`: as contas que receberam. */
export async function indicarEmGrupo(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, { membroIds, ...pedido }: IndicarEmGrupo):
  Promise<{ resultado: IndicacaoEmGrupo; avisar: string[]; indicada: AulaIndicada | null } | 'sem_membro' | 'sem_aula'> {
  if (!AULAS.has(pedido.aulaId)) return 'sem_aula';
  const ids = [...new Set(membroIds)];
  const pessoas = await tx.select({ membroId: membros.id, nome: usuarios.nome }).from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.id, ids))).orderBy(usuarios.nome);
  if (pessoas.length !== ids.length) return 'sem_membro';
  const puladas: IndicacaoEmGrupo['puladas'] = [];
  const avisar: string[] = [];
  let indicada: AulaIndicada | null = null;
  for (const p of pessoas) {
    const r = await indicarAula(tx, ctx, p.membroId, pedido);
    if (r === 'ja_indicada' || r === 'demais') puladas.push({ ...p, motivo: r });
    else if (typeof r !== 'string') { avisar.push(r.para); indicada = r.indicada; }
  }
  return { resultado: { indicadas: avisar.length, puladas }, avisar, indicada };
}

/** O que foi indicado nos últimos 60 dias, por aula, da mais recente para a mais antiga. Sem nota. */
export async function aulasDaIgreja(tx: Transacao, igrejaId: string): Promise<AulasDaIgreja> {
  const linhas = await tx.select({ aulaId: aulasIndicadas.aulaId, membroId: aulasIndicadas.membroId, nome: usuarios.nome, feitaEm: aulasIndicadas.feitaEm })
    .from(aulasIndicadas).innerJoin(membros, eq(membros.id, aulasIndicadas.membroId)).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(aulasIndicadas.igrejaId, igrejaId), gt(aulasIndicadas.criadoEm, sql`now() - interval '60 days'`)))
    .orderBy(desc(aulasIndicadas.criadoEm), usuarios.nome);
  const porAula = new Map<string, AulasDaIgreja['itens'][number]>();
  for (const { aulaId, membroId, nome, feitaEm } of linhas) {
    const aula = AULAS.get(aulaId);
    if (!aula) continue;
    const item = porAula.get(aulaId) ?? { aulaId, ...aula, feitas: 0, pessoas: [] };
    porAula.set(aulaId, item);
    // A lista vem do pedido mais novo para o mais antigo: o primeiro de cada pessoa é o que vale.
    if (item.pessoas.some((p) => p.membroId === membroId)) continue;
    item.pessoas.push({ membroId, nome, feitaEm: feitaEm?.toISOString() ?? null });
    if (feitaEm) item.feitas++;
  }
  for (const item of porAula.values()) item.pessoas.sort((a, b) => Number(!!a.feitaEm) - Number(!!b.feitaEm) || a.nome.localeCompare(b.nome, 'pt-BR'));
  return { itens: [...porAula.values()] };
}

export async function retirarIndicacao(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, id: string): Promise<boolean> {
  const [apagada] = await tx.delete(aulasIndicadas).where(and(eq(aulasIndicadas.id, id), eq(aulasIndicadas.igrejaId, ctx.igrejaId)))
    .returning({ aulaId: aulasIndicadas.aulaId, membroId: aulasIndicadas.membroId });
  if (apagada) await auditar(tx, ctx, 'apagar', 'aulas_indicadas', id, { membroId: apagada.membroId, titulo: AULAS.get(apagada.aulaId)?.titulo ?? '' });
  return !!apagada;
}
