import { datasEspeciaisAte, type DataEspecial } from '@mgb/contratos';
import { and, gte, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';

const BRT = 3 * 3600_000;
const diaBrasilia = (d: Date) => new Date(d.getTime() - BRT).toISOString().slice(0, 10);

/** Datas especiais dos próximos dias com os encontros já marcados em cada uma. Roda dentro de comContexto. */
export async function datasEspeciais(tx: Transacao, dias: number, agora = new Date()): Promise<DataEspecial[]> {
  const hoje = diaBrasilia(agora);
  const de = new Date(Date.parse(`${hoje}T00:00:00Z`) + BRT);
  const ate = new Date(de.getTime() + (dias + 1) * 86_400_000);
  const lista = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo }).from(cultos)
    .where(and(gte(cultos.data, de), lte(cultos.data, ate)));
  const porDia = new Map<string, DataEspecial['encontros']>();
  for (const c of lista) {
    const d = diaBrasilia(c.data);
    porDia.set(d, [...(porDia.get(d) ?? []), { id: c.id, tipo: c.tipo, titulo: c.titulo ?? null }]);
  }
  return datasEspeciaisAte(hoje, dias, porDia);
}
