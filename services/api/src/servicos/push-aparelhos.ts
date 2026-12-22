import { desc } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { inscricoesPush } from '../db/esquema/index.js';

/** Aparelhos da pessoa do contexto (a RLS só mostra os dela), do mais recente ao mais antigo. */
export async function listarAparelhos(tx: Transacao) {
  const linhas = await tx.select({ id: inscricoesPush.id, aparelho: inscricoesPush.aparelho, criadoEm: inscricoesPush.criadoEm })
    .from(inscricoesPush).orderBy(desc(inscricoesPush.alteradoEm));
  return linhas.map((l) => ({ id: l.id, aparelho: l.aparelho, criadoEm: l.criadoEm.toISOString() }));
}
