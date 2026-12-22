import type { SugestaoMusica } from '@mgb/contratos';
import { and, asc, countDistinct, eq, inArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, membros, repertorioItens, repertorios, sugestoesMusica, usuarios } from '../db/esquema/index.js';

/** Pedido atendido: a música entrou em culto ou evento (não ensaio) marcado para depois do pedido. */
const atendida = sql`exists (
  select 1 from ${repertorioItens} i join ${repertorios} r on r.id = i.repertorio_id join ${cultos} c on c.id = r.culto_id
   where i.musica_id = ${sugestoesMusica.musicaId} and c.tipo <> 'ensaio' and c.data > ${sugestoesMusica.criadoEm})`;

/** Quantas músicas pedidas ainda esperam resposta na igreja do contexto. */
export async function contarSugestoesEsperando(tx: Transacao): Promise<number> {
  const [r] = await tx.select({ n: countDistinct(sugestoesMusica.musicaId) }).from(sugestoesMusica).where(sql`not ${atendida}`);
  return r?.n ?? 0;
}

/** Sugestões que ainda esperam: as que não entraram em culto ou evento marcado para depois do pedido. */
export async function sugestoesDasMusicas(tx: Transacao, musicaIds: string[]): Promise<Map<string, SugestaoMusica>> {
  const linhas = await tx.select({
    musicaId: sugestoesMusica.musicaId, nome: usuarios.nome, recado: sugestoesMusica.recado,
    minha: sql<boolean>`${membros.usuarioId} = mgb_usuario_atual()`,
  })
    .from(sugestoesMusica)
    .innerJoin(membros, eq(membros.id, sugestoesMusica.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(inArray(sugestoesMusica.musicaId, musicaIds), sql`not ${atendida}`))
    .orderBy(asc(sugestoesMusica.criadoEm));
  return new Map([...Map.groupBy(linhas, (l) => l.musicaId)].map(([id, ls]) => [id, {
    por: ls.map(({ nome, recado }) => ({ nome, recado })), minha: ls.some((l) => l.minha),
  }]));
}

const meuMembro = (tx: Transacao, ctx: { usuarioId: string; igrejaId: string }) =>
  tx.select({ id: membros.id }).from(membros).where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId)));

/** Sugerir de novo renova a data: vale outra vez mesmo que a música já tenha sido tocada. */
export async function sugerir(tx: Transacao, ctx: { usuarioId: string; igrejaId: string }, musicaId: string, recado: string | null): Promise<void> {
  const [eu] = await meuMembro(tx, ctx);
  await tx.insert(sugestoesMusica).values({ igrejaId: ctx.igrejaId, membroId: eu!.id, musicaId, recado })
    .onConflictDoUpdate({ target: [sugestoesMusica.membroId, sugestoesMusica.musicaId], set: { recado, criadoEm: sql`now()` } });
}

/** Tira a própria sugestão ou, com `todas`, a de todo mundo. Devolve se havia alguma. */
export async function tirarSugestao(tx: Transacao, ctx: { usuarioId: string; igrejaId: string }, musicaId: string, todas: boolean): Promise<boolean> {
  const desta = and(eq(sugestoesMusica.igrejaId, ctx.igrejaId), eq(sugestoesMusica.musicaId, musicaId));
  const apagadas = await tx.delete(sugestoesMusica)
    .where(todas ? desta : and(desta, inArray(sugestoesMusica.membroId, meuMembro(tx, ctx)))).returning({ id: sugestoesMusica.id });
  return apagadas.length > 0;
}
