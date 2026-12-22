import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas } from '../db/esquema/index.js';
import { auditar } from './auditoria.js';

/** Dos encontros pedidos, os que têm escala em rascunho. Vale também para quem não é da liderança (só o id, sem nomes). */
export async function cultosEmRascunho(tx: Transacao, cultoIds: string[]): Promise<Set<string>> {
  if (cultoIds.length === 0) return new Set();
  const { rows } = await tx.execute<{ culto_id: string }>(
    sql`SELECT culto_id FROM mgb_cultos_em_rascunho(${sql.param(cultoIds)}::uuid[])`);
  return new Set(rows.map((r) => r.culto_id));
}

/** Quem entra agora fica em rascunho? Vale o pedido; sem pedido, segue o que já está no encontro. */
export async function entraEmRascunho(tx: Transacao, cultoId: string, pedido?: boolean): Promise<boolean> {
  return pedido ?? (await cultosEmRascunho(tx, [cultoId])).has(cultoId);
}

/**
 * Publica a escala em rascunho destes encontros. A entrada na escala passa a contar de agora:
 * os prazos dos avisos ("você foi escalado", lembretes) partem do momento em que a pessoa pôde saber.
 * Roda dentro de comContexto (liderança).
 */
export async function publicarEscala(
  tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, cultoIds: string[],
): Promise<{ encontros: number; pessoas: number }> {
  const lista = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos)
    .where(inArray(cultos.id, cultoIds)).orderBy(asc(cultos.id)).for('update');
  let encontros = 0;
  let pessoas = 0;
  for (const c of lista) {
    const linhas = await tx.select().from(escalas).where(eq(escalas.cultoId, c.id)).orderBy(asc(escalas.criadoEm), asc(escalas.id));
    const publicadas = linhas.filter((l) => !l.rascunho);
    const novas = linhas.filter((l) => l.rascunho);
    if (novas.length === 0) continue;
    // Enquanto era rascunho, a pessoa pode ter assumido uma troca na mesma função: não entra duas vezes.
    const repetidas = novas.filter((n) => n.membroId && publicadas.some((p) => p.membroId === n.membroId && p.funcao === n.funcao));
    if (repetidas.length) await tx.delete(escalas).where(inArray(escalas.id, repetidas.map((r) => r.id)));
    const entram = novas.filter((n) => !repetidas.includes(n));
    for (const [k, n] of entram.entries()) {
      // Um milissegundo entre uma e outra mantém a ordem em que a liderança montou.
      await tx.update(escalas).set({ rascunho: false, criadoEm: sql`now() + ${k} * interval '1 millisecond'` })
        .where(and(eq(escalas.id, n.id), eq(escalas.rascunho, true)));
    }
    const quantas = new Set(entram.map((n) => n.membroId ?? `convidado:${n.convidadoNome}`)).size;
    await auditar(tx, ctx, 'publicar_escala', 'cultos', c.id, { pessoas: quantas, data: c.data.toISOString() });
    encontros += 1;
    pessoas += quantas;
  }
  return { encontros, pessoas };
}
