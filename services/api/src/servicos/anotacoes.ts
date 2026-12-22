import type { AnotacaoMusica } from '@mgb/contratos';
import { and, eq, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { anotacoesMusica } from '../db/esquema/index.js';

/** As anotações de quem pede. A RLS já esconde as dos outros. */
export const minhasAnotacoes = (tx: Transacao): Promise<AnotacaoMusica[]> =>
  tx.select({ musicaId: anotacoesMusica.musicaId, texto: anotacoesMusica.texto }).from(anotacoesMusica);

/** Uma por pessoa em cada música. Texto vazio apaga. */
export async function anotar(tx: Transacao, ctx: { usuarioId: string; igrejaId: string }, musicaId: string, texto: string): Promise<void> {
  if (!texto) {
    await tx.delete(anotacoesMusica).where(and(eq(anotacoesMusica.igrejaId, ctx.igrejaId), eq(anotacoesMusica.musicaId, musicaId)));
    return;
  }
  await tx.insert(anotacoesMusica).values({ ...ctx, musicaId, texto })
    .onConflictDoUpdate({ target: [anotacoesMusica.usuarioId, anotacoesMusica.igrejaId, anotacoesMusica.musicaId], set: { texto: sql`excluded.texto` } });
}
