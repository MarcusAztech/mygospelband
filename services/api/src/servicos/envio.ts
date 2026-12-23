import { DIAS_PARA_ENVIAR } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** A hora da prática: a do aparelho, quando dá para acreditar nela. */
export function quandoFoi(feitoEm: string | undefined, agora = new Date()): Date {
  const feito = feitoEm ? new Date(feitoEm) : agora;
  const atraso = agora.getTime() - feito.getTime();
  return atraso >= 0 && atraso <= DIAS_PARA_ENVIAR * 86_400_000 ? feito : agora;
}

/** A prática que este mesmo envio já gravou. O aparelho repete quando a resposta se perde no caminho. */
export async function praticaDoEnvio(tx: Transacao, usuarioId: string, envioId: string | undefined) {
  if (!envioId) return null;
  const [pratica] = await tx.select().from(praticas).where(and(eq(praticas.usuarioId, usuarioId), eq(praticas.envioId, envioId)));
  return pratica ?? null;
}
