import { InstrumentoBatida, type BatidasCombinadas, type CombinarBatida } from '@mgb/contratos';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { BATIDAS } from '../conteudo/batidas.js';
import type { Transacao } from '../db/cliente.js';
import { batidasCombinadas, musicas } from '../db/esquema/index.js';
import { auditar } from './auditoria.js';

const achar = (id: string, instrumento: InstrumentoBatida) => BATIDAS.find((b) => b.id === id && b.instrumentos.includes(instrumento));

/** O que a igreja combinou para a música, por instrumento. Nulo se a igreja não enxerga a música. Roda dentro de comContexto. */
export async function batidasDaIgreja(tx: Transacao, igrejaId: string, musicaId: string): Promise<BatidasCombinadas | null> {
  if (!(await tituloDaMusica(tx, musicaId))) return null;
  const linhas = await tx.select({ instrumento: batidasCombinadas.instrumento, batidaId: batidasCombinadas.batidaId }).from(batidasCombinadas)
    .where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, musicaId))).orderBy(asc(batidasCombinadas.instrumento));
  // Batida que saiu da biblioteca não aparece mais.
  return { itens: linhas.flatMap((l) => {
    const instrumento = InstrumentoBatida.parse(l.instrumento);
    const b = achar(l.batidaId, instrumento);
    return b ? [{ instrumento, batida: { id: b.id, nome: b.nome } }] : [];
  }) };
}

/** Combina ou, com `batidaId` nulo, desfaz. Só a liderança. */
export async function combinarBatida(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string, { instrumento, batidaId }: CombinarBatida):
  Promise<BatidasCombinadas | 'sem_musica' | 'sem_batida'> {
  const titulo = await tituloDaMusica(tx, musicaId);
  if (!titulo) return 'sem_musica';
  const batida = batidaId === null ? null : achar(batidaId, instrumento);
  if (batida === undefined) return 'sem_batida';
  const { igrejaId } = ctx;
  if (batida) {
    await tx.insert(batidasCombinadas).values({ igrejaId, musicaId, instrumento, batidaId: batida.id })
      .onConflictDoUpdate({ target: [batidasCombinadas.igrejaId, batidasCombinadas.musicaId, batidasCombinadas.instrumento], set: { batidaId: batida.id } });
  } else {
    await tx.delete(batidasCombinadas).where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, musicaId), eq(batidasCombinadas.instrumento, instrumento)));
  }
  await auditar(tx, ctx, 'combinar_batida', 'musicas', musicaId, { titulo, instrumento, batida: batida?.nome ?? null });
  return (await batidasDaIgreja(tx, igrejaId, musicaId))!;
}

/** Ao juntar músicas repetidas, passa para a que fica o que ela ainda não tem combinado. */
export async function passarBatidas(tx: Transacao, igrejaId: string, ficaId: string, repetidaId: string): Promise<void> {
  await tx.update(batidasCombinadas).set({ musicaId: ficaId }).where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, repetidaId),
    sql`${batidasCombinadas.instrumento} not in (select b.instrumento from batidas_combinadas b where b.igreja_id = ${igrejaId} and b.musica_id = ${ficaId})`));
}

async function tituloDaMusica(tx: Transacao, musicaId: string): Promise<string | undefined> {
  const [m] = await tx.select({ titulo: musicas.titulo }).from(musicas).where(and(eq(musicas.id, musicaId), isNull(musicas.retiradaEm)));
  return m?.titulo;
}
