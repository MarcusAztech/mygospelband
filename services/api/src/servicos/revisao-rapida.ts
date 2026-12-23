import { InstrumentoEnsino, type RevisaoRapida } from '@mgb/contratos';
import { and, desc, eq, lte, max } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { montarRevisao } from '../conteudo/revisao-rapida.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas, progressoAulas } from '../db/esquema/index.js';

/** As aulas concluídas que já passaram do dia de rever, com um exercício de cada. */
export async function revisaoRapida(banco: Banco, usuarioId: string): Promise<RevisaoRapida> {
  const hoje = diaLocal(new Date());
  const [vencidas, instrumentos] = await comContexto(banco, { usuarioId }, async (tx) => [
    await tx.select({ aulaId: progressoAulas.aulaId, revisarEm: progressoAulas.revisarEm }).from(progressoAulas)
      .where(and(eq(progressoAulas.usuarioId, usuarioId), eq(progressoAulas.concluida, true), lte(progressoAulas.revisarEm, hoje))).orderBy(progressoAulas.aulaId),
    await tx.select({ instrumento: praticas.instrumento }).from(praticas).where(eq(praticas.usuarioId, usuarioId))
      .groupBy(praticas.instrumento).orderBy(desc(max(praticas.criadoEm))),
  ] as const);
  const praticados = instrumentos.flatMap(({ instrumento }) => { const i = InstrumentoEnsino.safeParse(instrumento); return i.success ? [i.data] : []; });
  return montarRevisao(vencidas.map((v) => ({ aulaId: v.aulaId, revisarEm: v.revisarEm! })), praticados, hoje);
}
