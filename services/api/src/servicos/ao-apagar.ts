import type { AoApagarMinisterio } from '@mgb/contratos';
import { and, count, eq, gt, isNull } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { conversaMensagens, cultos, equipes, escalasFixas, ministerioMembros, ministerios, pedidosMinisterio } from '../db/esquema/index.js';

/** Conta o que some (vai junto no banco) e o que fica sem ministério ao apagar. Null se o ministério não existe. */
export async function aoApagarMinisterio(tx: Transacao, ministerioId: string, agora = new Date()): Promise<AoApagarMinisterio | null> {
  const [m] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, ministerioId));
  if (!m) return null;
  const n = async (q: PromiseLike<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  // Uma consulta de cada vez: todas usam a mesma conexão da transação.
  const [pessoas, mensagens, lugaresFixos, pedidos, encontrosFuturos, quantasEquipes] = [
    await n(tx.select({ n: count() }).from(ministerioMembros).where(eq(ministerioMembros.ministerioId, ministerioId))),
    await n(tx.select({ n: count() }).from(conversaMensagens).where(and(eq(conversaMensagens.ministerioId, ministerioId), isNull(conversaMensagens.apagadaEm)))),
    await n(tx.select({ n: count() }).from(escalasFixas).where(eq(escalasFixas.ministerioId, ministerioId))),
    await n(tx.select({ n: count() }).from(pedidosMinisterio).where(and(eq(pedidosMinisterio.ministerioId, ministerioId), eq(pedidosMinisterio.estado, 'pendente')))),
    await n(tx.select({ n: count() }).from(cultos).where(and(eq(cultos.ministerioId, ministerioId), gt(cultos.data, agora)))),
    await n(tx.select({ n: count() }).from(equipes).where(eq(equipes.ministerioId, ministerioId))),
  ];
  return { nome: m.nome, pessoas, mensagens, lugaresFixos, pedidos, encontrosFuturos, equipes: quantasEquipes };
}
