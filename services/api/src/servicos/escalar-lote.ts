import { mesDe } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { escalas } from '../db/esquema/index.js';
import { auditar } from './auditoria.js';
import { indisponiveisEm } from './indisponivel.js';
import { entraEmRascunho } from './rascunho.js';
import { encontrosPorMes, limitesDosMembros, noLimite } from './limite.js';
import { encontroQueChoca, encontrosPerto } from './choques.js';

export type MotivoPulado = 'ja_escalado' | 'indisponivel' | 'no_limite' | 'em_outro_encontro';
export interface ItemLote { membroId: string; nome: string; funcao: string }

/**
 * Escala várias pessoas de uma vez no encontro (equipe salva ou cópia de outro encontro).
 * Pula quem já está nessa função, quem marcou que não pode na data, quem chegou no limite do mês
 * e quem está em outro encontro a menos de 3 horas.
 * Roda dentro de comContexto (liderança).
 */
export async function escalarEmLote(
  tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, culto: { id: string; data: Date },
  itens: ItemLote[], origem: Record<string, unknown>, rascunhoPedido?: boolean,
): Promise<{ escalados: number; pulados: { nome: string; funcao: string; motivo: MotivoPulado }[] }> {
  const ja = await tx.select({ membroId: escalas.membroId, funcao: escalas.funcao }).from(escalas).where(eq(escalas.cultoId, culto.id));
  const rascunho = await entraEmRascunho(tx, culto.id, rascunhoPedido);
  const ids = [...new Set(itens.map((i) => i.membroId))];
  const naoPodem = await indisponiveisEm(tx, culto.data, ids);
  const limites = await limitesDosMembros(tx, ids);
  const noMes = await encontrosPorMes(tx, [...limites.keys()], [mesDe(culto.data)]);
  const perto = await encontrosPerto(tx, ids, [culto.data]);
  const pulados: { nome: string; funcao: string; motivo: MotivoPulado }[] = [];
  let escalados = 0;
  for (const i of itens) {
    if (ja.some((j) => j.membroId === i.membroId && j.funcao === i.funcao)) { pulados.push({ nome: i.nome, funcao: i.funcao, motivo: 'ja_escalado' }); continue; }
    if (naoPodem.has(i.membroId)) { pulados.push({ nome: i.nome, funcao: i.funcao, motivo: 'indisponivel' }); continue; }
    if (encontroQueChoca(perto.get(i.membroId) ?? [], culto.id, culto.data)) {
      pulados.push({ nome: i.nome, funcao: i.funcao, motivo: 'em_outro_encontro' }); continue;
    }
    // Já está neste encontro em outra função: não conta de novo no limite.
    const jaNoEncontro = ja.some((j) => j.membroId === i.membroId);
    if (!jaNoEncontro && noLimite(limites.get(i.membroId), noMes.get(i.membroId)?.get(mesDe(culto.data)), culto.data)) {
      pulados.push({ nome: i.nome, funcao: i.funcao, motivo: 'no_limite' }); continue;
    }
    const [e] = await tx.insert(escalas).values({ igrejaId: ctx.igrejaId, cultoId: culto.id, membroId: i.membroId, funcao: i.funcao, rascunho }).returning();
    await auditar(tx, ctx, 'escalar', 'escalas', e!.id, { membroId: i.membroId, funcao: i.funcao, ...(rascunho && { rascunho }), ...origem });
    ja.push({ membroId: i.membroId, funcao: i.funcao });
    escalados++;
  }
  return { escalados, pulados };
}
