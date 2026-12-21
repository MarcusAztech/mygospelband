import type { Transacao } from '../db/cliente.js';
import { auditoria } from '../db/esquema/index.js';

/** Registra quem fez o quê na igreja. Roda na mesma transação da mudança. */
export async function auditar(tx: Transacao, ctx: { igrejaId: string; usuarioId: string },
  acao: string, entidade: string, entidadeId: string, depois?: unknown) {
  await tx.insert(auditoria).values({
    igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao, entidade, entidadeId, depois: depois ?? null, via: 'api',
  });
}
