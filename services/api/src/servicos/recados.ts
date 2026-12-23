import type { LeiturasDoRecado, Recado } from '@mgb/contratos';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { membros, recados, recadosLidos, usuarios } from '../db/esquema/index.js';

/**
 * Mural da igreja: fixados primeiro, depois do mais novo para o mais velho. Roda dentro de comContexto.
 * Com `euId`, diz se a conta já leu cada recado; com `lideranca`, conta quantas pessoas da igreja já leram.
 */
export async function listarRecados(tx: Transacao, limite = 30, opcoes: { euId?: string; lideranca?: boolean } = {}): Promise<Recado[]> {
  const { euId, lideranca = false } = opcoes;
  const linhas = await tx.select({
    id: recados.id, texto: recados.texto, fixado: recados.fixado, criadoEm: recados.criadoEm,
    nome: usuarios.nome, avatar: usuarios.avatar,
    lido: euId
      ? sql<boolean>`exists (select 1 from recados_lidos l where l.recado_id = ${recados.id} and l.usuario_id = ${euId})`
      : sql<boolean | null>`null`,
    lidos: lideranca
      ? sql<number>`(select count(*)::int from recados_lidos l join membros m on m.igreja_id = ${recados.igrejaId} and m.usuario_id = l.usuario_id
          where l.recado_id = ${recados.id} and l.usuario_id is distinct from ${recados.autorId})`
      : sql<number | null>`null`,
    total: lideranca
      ? sql<number>`(select count(*)::int from membros m where m.igreja_id = ${recados.igrejaId} and m.usuario_id is distinct from ${recados.autorId})`
      : sql<number | null>`null`,
  }).from(recados)
    .leftJoin(usuarios, eq(usuarios.id, recados.autorId))
    .orderBy(desc(recados.fixado), desc(recados.criadoEm))
    .limit(limite);
  return linhas.map((l) => ({
    id: l.id, texto: l.texto, fixado: l.fixado, criadoEm: l.criadoEm.toISOString(),
    autor: l.nome === null ? null : { nome: l.nome, avatar: l.avatar },
    ...(euId ? { lido: !!l.lido } : {}),
    ...(lideranca ? { leituras: { lidos: l.lidos ?? 0, total: l.total ?? 0 } } : {}),
  }));
}

/** Marca a leitura da conta nos recados vistos. Ids de outra igreja ou já apagados são ignorados. Devolve quantos ficaram marcados agora. */
export async function marcarRecadosLidos(tx: Transacao, igrejaId: string, usuarioId: string, ids: string[]): Promise<number> {
  const validos = await tx.select({ id: recados.id }).from(recados)
    .where(and(eq(recados.igrejaId, igrejaId), inArray(recados.id, ids)));
  if (validos.length === 0) return 0;
  const novos = await tx.insert(recadosLidos)
    .values(validos.map((v) => ({ igrejaId, recadoId: v.id, usuarioId })))
    .onConflictDoNothing()
    .returning({ id: recadosLidos.recadoId });
  return novos.length;
}

/** Quem leu (do primeiro ao último) e quem da igreja ainda não leu. Só faz sentido para a liderança; a RLS esconde as leituras dos outros. Null se o recado não existe. */
export async function leiturasDoRecado(tx: Transacao, igrejaId: string, recadoId: string): Promise<LeiturasDoRecado | null> {
  const [recado] = await tx.select({ autorId: recados.autorId }).from(recados).where(and(eq(recados.id, recadoId), eq(recados.igrejaId, igrejaId)));
  if (!recado) return null;
  const pessoas = await tx.select({ id: usuarios.id, nome: usuarios.nome, avatar: usuarios.avatar, lidoEm: recadosLidos.lidoEm })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .leftJoin(recadosLidos, and(eq(recadosLidos.recadoId, recadoId), eq(recadosLidos.usuarioId, membros.usuarioId)))
    .where(eq(membros.igrejaId, igrejaId))
    .orderBy(asc(recadosLidos.lidoEm), asc(usuarios.nome));
  const outros = pessoas.filter((p) => p.id !== recado.autorId);
  return {
    leram: outros.filter((p) => p.lidoEm).map((p) => ({ nome: p.nome, avatar: p.avatar, lidoEm: p.lidoEm!.toISOString() })),
    faltam: outros.filter((p) => !p.lidoEm).map((p) => ({ nome: p.nome, avatar: p.avatar })),
  };
}
