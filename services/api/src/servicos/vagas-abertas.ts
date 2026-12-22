import { indisponivelEm, vagasAbertasPara, type VagaAberta } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { membros } from '../db/esquema/index.js';
import { marcacoesDosMembros } from './indisponivel.js';
import { listarCultos } from './ministerio.js';
import { listarMinisterios } from './ministerios.js';

export const DIAS_VAGAS = 30;

/** Vagas abertas que a conta pode pegar nesta igreja. Roda dentro de comContexto. */
export async function vagasAbertas(tx: Transacao, igrejaId: string, usuarioId: string, agora = new Date(), apenasCulto?: string): Promise<VagaAberta[]> {
  const [eu] = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  if (!eu) return [];
  const cultos = (await listarCultos(tx, agora, new Date(agora.getTime() + DIAS_VAGAS * 86_400_000)))
    .filter((c) => !apenasCulto || c.id === apenasCulto);
  if (cultos.length === 0) return [];
  const marcacoes = await marcacoesDosMembros(tx, [eu.id]);
  const indisponivel = new Set(cultos.filter((c) => marcacoes.some((m) => indisponivelEm(m, new Date(c.data)))).map((c) => c.id));
  return vagasAbertasPara({ cultos, ministerios: await listarMinisterios(tx), usuarioId, agora, dias: DIAS_VAGAS, indisponivelEm: indisponivel });
}
