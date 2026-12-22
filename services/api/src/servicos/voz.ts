import { sugerirTom, type ExtensaoVoz, type ExtremosMelodia, type TonsPorVoz } from '@mgb/contratos';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { membros, musicaVersoes, usuarios } from '../db/esquema/index.js';

const lerVoz = (l: { vozGrave: number | null; vozAguda: number | null } | undefined): ExtensaoVoz | null =>
  (l && l.vozGrave !== null && l.vozAguda !== null ? { grave: l.vozGrave, aguda: l.vozAguda } : null);

export async function minhaVoz(tx: Transacao, usuarioId: string): Promise<ExtensaoVoz | null> {
  const [l] = await tx.select({ vozGrave: usuarios.vozGrave, vozAguda: usuarios.vozAguda }).from(usuarios).where(eq(usuarios.id, usuarioId));
  return lerVoz(l);
}

export async function definirVoz(tx: Transacao, usuarioId: string, voz: ExtensaoVoz | null): Promise<void> {
  await tx.update(usuarios).set({ vozGrave: voz?.grave ?? null, vozAguda: voz?.aguda ?? null }).where(eq(usuarios.id, usuarioId));
}

/** Falso se a versão não é desta igreja: a de referência, da comunidade, a igreja não altera. */
export async function definirMelodia(tx: Transacao, igrejaId: string, musicaId: string, versaoId: string, melodia: ExtremosMelodia | null): Promise<boolean> {
  const mudou = await tx.update(musicaVersoes).set({ melodia })
    .where(and(eq(musicaVersoes.id, versaoId), eq(musicaVersoes.musicaId, musicaId), eq(musicaVersoes.igrejaId, igrejaId))).returning({ id: musicaVersoes.id });
  return mudou.length > 0;
}

/** Nulo se a igreja não enxerga a versão. Devolve o tom de cada pessoa que mediu a voz, nunca as notas dela. */
export async function tonsPorVoz(tx: Transacao, igrejaId: string, musicaId: string, versaoId: string): Promise<TonsPorVoz | null> {
  const [versao] = await tx.select({ melodia: musicaVersoes.melodia }).from(musicaVersoes)
    .where(and(eq(musicaVersoes.id, versaoId), eq(musicaVersoes.musicaId, musicaId)));
  if (!versao) return null;
  const { melodia } = versao;
  if (!melodia) return { melodia: null, itens: [] };
  const cantores = await tx.select({ membroId: membros.id, nome: usuarios.nome, vozGrave: usuarios.vozGrave, vozAguda: usuarios.vozAguda })
    .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, igrejaId), isNotNull(usuarios.vozGrave))).orderBy(asc(usuarios.nome));
  return { melodia, itens: cantores.map((c) => ({ membroId: c.membroId, nome: c.nome, ...sugerirTom(melodia, lerVoz(c)!) })) };
}
