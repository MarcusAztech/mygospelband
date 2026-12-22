import { mesDe } from '@mgb/contratos';
import { and, eq, gte, inArray, isNotNull, lte, ne } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, ministerioMembros, usuarios } from '../db/esquema/index.js';
import { limitesDoMes } from './planilha.js';

/** Limite de cada membro ("até N vezes por mês"); só quem marcou. */
export async function limitesDosMembros(tx: Transacao, membroIds: string[]): Promise<Map<string, number>> {
  if (membroIds.length === 0) return new Map();
  const linhas = await tx.select({ id: membros.id, max: membros.maxPorMes }).from(membros).where(inArray(membros.id, membroIds));
  return new Map(linhas.flatMap((l) => (l.max ? [[l.id, l.max] as const] : [])));
}

/**
 * Encontros em que cada membro está na escala (sem contar recusas), por mês de Brasília:
 * membroId → "AAAA-MM" → horários dos encontros (ms), em ordem. Duas funções no mesmo encontro contam uma vez.
 */
export async function encontrosPorMes(tx: Transacao, membroIds: string[], meses: string[]) {
  const mapa = new Map<string, Map<string, number[]>>();
  if (membroIds.length === 0 || meses.length === 0) return mapa;
  const ordenados = [...new Set(meses)].sort();
  const de = limitesDoMes(ordenados[0]!).de;
  const ate = limitesDoMes(ordenados[ordenados.length - 1]!).ate;
  const linhas = await tx.selectDistinct({ membroId: escalas.membroId, cultoId: cultos.id, data: cultos.data })
    .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(inArray(escalas.membroId, membroIds), ne(escalas.confirmacao, 'recusado'), gte(cultos.data, de), lte(cultos.data, ate)));
  for (const l of linhas) {
    if (!l.membroId) continue;
    const porMes = mapa.get(l.membroId) ?? new Map<string, number[]>();
    const lista = porMes.get(mesDe(l.data)) ?? [];
    if (!lista.includes(l.data.getTime())) lista.push(l.data.getTime());
    porMes.set(mesDe(l.data), lista);
    mapa.set(l.membroId, porMes);
  }
  for (const porMes of mapa.values()) for (const lista of porMes.values()) lista.sort((a, b) => a - b);
  return mapa;
}

/** Já chegou no limite do mês do encontro sem contar este encontro? */
export function noLimite(max: number | undefined, horarios: number[] | undefined, data: Date): boolean {
  if (!max) return false;
  return (horarios ?? []).filter((h) => h !== data.getTime()).length >= max;
}

/** Este encontro passa do limite? (os primeiros N do mês valem; do N+1º em diante, passa) */
export function passouDoLimite(max: number | undefined, horarios: number[] | undefined, data: Date): boolean {
  if (!max || !horarios) return false;
  const i = horarios.indexOf(data.getTime());
  return i >= max;
}

/**
 * Quem marcou "pelo menos N vezes por mês" (do ministério, se informado) e está abaixo disso no mês "AAAA-MM",
 * contando os encontros da igreja toda (sem recusa; rascunho conta). Roda dentro de comContexto.
 */
export async function abaixoDoMinimo(tx: Transacao, mes: string, ministerioId?: string) {
  const pessoas = ministerioId
    ? await tx.select({ membroId: membros.id, nome: usuarios.nome, min: membros.minPorMes }).from(ministerioMembros)
      .innerJoin(membros, eq(membros.id, ministerioMembros.membroId)).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
      .where(and(eq(ministerioMembros.ministerioId, ministerioId), isNotNull(membros.minPorMes)))
    : await tx.select({ membroId: membros.id, nome: usuarios.nome, min: membros.minPorMes }).from(membros)
      .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(isNotNull(membros.minPorMes));
  if (pessoas.length === 0) return [];
  const noMes = await encontrosPorMes(tx, pessoas.map((p) => p.membroId), [mes]);
  return pessoas.flatMap((p) => {
    const tem = noMes.get(p.membroId)?.get(mes)?.length ?? 0;
    return tem < p.min! ? [{ membroId: p.membroId, nome: p.nome ?? 'Alguém', min: p.min!, tem }] : [];
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Meu mês nesta igreja (ver MeuMes). Sem rascunho: a pessoa só conta o que já foi publicado. Roda dentro de comContexto. */
export async function meuMes(tx: Transacao, igrejaId: string, usuarioId: string, mes: string) {
  const [eu] = await tx.select({ id: membros.id, max: membros.maxPorMes, min: membros.minPorMes }).from(membros)
    .where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  const { de, ate } = limitesDoMes(mes);
  const linhas = await tx.selectDistinct({ cultoId: cultos.id }).from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(escalas.membroId, eu!.id), ne(escalas.confirmacao, 'recusado'), eq(escalas.rascunho, false), gte(cultos.data, de), lte(cultos.data, ate)));
  return { mes, encontros: linhas.length, maxPorMes: eu!.max, minPorMes: eu!.min };
}
