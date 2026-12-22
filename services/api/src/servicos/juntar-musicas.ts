import { and, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { musicas, musicaVersoes, preparos, publicacoes, repertorioItens, sessoesPratica } from '../db/esquema/index.js';
import { passarBatidas } from './batidas-combinadas.js';

type Junta = { resultado: 'ok'; repetida: typeof musicas.$inferSelect } | { resultado: 'nada' | 'publicada' };

/**
 * Passa tudo da música repetida para a que fica e apaga a repetida. Letras e partituras vão com as versões.
 * A repetida precisa ser do banco da igreja; a que fica pode ser do catálogo público.
 * Treinos, sugestões e anotações são de cada pessoa (RLS): quem os passa é a função mgb_juntar_musicas, no banco.
 */
export async function juntarMusicas(tx: Transacao, igrejaId: string, ficaId: string, repetidaId: string): Promise<Junta> {
  if (ficaId === repetidaId) return { resultado: 'nada' };
  // Tranca a repetida: ninguém a põe num repertório enquanto ela some.
  const [repetida] = await tx.select().from(musicas).where(and(eq(musicas.id, repetidaId), eq(musicas.igrejaId, igrejaId))).for('update');
  const [fica] = await tx.select().from(musicas).where(and(eq(musicas.id, ficaId), isNull(musicas.retiradaEm)));
  if (!repetida || !fica) return { resultado: 'nada' };
  const [publicada] = await tx.select({ id: publicacoes.id }).from(publicacoes)
    .where(and(eq(publicacoes.musicaId, repetidaId), eq(publicacoes.situacao, 'publicada'))).limit(1);
  if (publicada) return { resultado: 'publicada' };

  // Só uma versão principal por música: a de quem fica vale mais.
  const [principal] = await tx.select({ id: musicaVersoes.id }).from(musicaVersoes)
    .where(and(eq(musicaVersoes.musicaId, ficaId), eq(musicaVersoes.igrejaId, igrejaId), eq(musicaVersoes.principal, true)));
  await tx.update(musicaVersoes).set({ musicaId: ficaId, ...(principal ? { principal: false } : {}) })
    .where(and(eq(musicaVersoes.musicaId, repetidaId), eq(musicaVersoes.igrejaId, igrejaId)));

  // Repertório que tinha as duas fica com uma só.
  await tx.delete(repertorioItens).where(and(eq(repertorioItens.musicaId, repetidaId), inArray(repertorioItens.repertorioId,
    tx.select({ id: repertorioItens.repertorioId }).from(repertorioItens).where(eq(repertorioItens.musicaId, ficaId)))));
  await tx.update(repertorioItens).set({ musicaId: ficaId }).where(eq(repertorioItens.musicaId, repetidaId));

  // Quem já marcou preparo na que fica mantém o dela; o outro some junto com a repetida.
  await tx.update(preparos).set({ musicaId: ficaId }).where(and(eq(preparos.musicaId, repetidaId), notInArray(preparos.membroId,
    tx.select({ id: preparos.membroId }).from(preparos).where(eq(preparos.musicaId, ficaId)))));
  await tx.update(sessoesPratica).set({ musicaId: ficaId }).where(eq(sessoesPratica.musicaId, repetidaId));

  await passarBatidas(tx, igrejaId, ficaId, repetidaId);
  await tx.execute(sql`SELECT mgb_juntar_musicas(${ficaId}, ${repetidaId})`);

  // Aproveita o que faltava no cadastro. O catálogo público não muda.
  if (fica.igrejaId === igrejaId) {
    await tx.update(musicas).set({
      autores: fica.autores.length ? fica.autores : repetida.autores,
      tomOriginal: fica.tomOriginal ?? repetida.tomOriginal,
      bpm: fica.bpm ?? repetida.bpm,
      temas: [...new Set([...fica.temas, ...repetida.temas])],
    }).where(eq(musicas.id, ficaId));
  }
  await tx.delete(musicas).where(eq(musicas.id, repetidaId));
  return { resultado: 'ok', repetida };
}
