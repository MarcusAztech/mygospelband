import type { ListaMetasMinisterio, MetaMinisterio } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

type Linha = { id: string; ministerio_id: string; titulo: string; total: number; feitos: number; prazo: string | null;
  concluida_em: Date | string | null; criado_em: Date | string };
const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
export const metaDoBanco = (l: Linha): MetaMinisterio => ({
  id: l.id, ministerioId: l.ministerio_id, titulo: l.titulo, total: l.total, feitos: l.feitos,
  prazo: l.prazo ? String(l.prazo).slice(0, 10) : null, concluidaEm: iso(l.concluida_em), criadoEm: iso(l.criado_em)!,
});

/** Acesso ao ministério: se existe, se a pessoa é dele e se é da liderança. */
export async function acessoAoMinisterio(tx: Transacao, ministerioId: string) {
  const { rows: [a] } = await tx.execute<{ existe: boolean; dele: boolean; lideranca: boolean; nome: string | null }>(sql`
    SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AS existe,
      mgb_na_conversa(${ministerioId}) AS dele, mgb_lidera_ministerio(${ministerioId}) AS lideranca,
      (SELECT nome FROM ministerios WHERE id = ${ministerioId}) AS nome`);
  return a!;
}

export async function lerMeta(tx: Transacao, id: string): Promise<MetaMinisterio | null> {
  const { rows } = await tx.execute<Linha>(sql`
    SELECT id, ministerio_id, titulo, total, feitos, prazo, concluida_em, criado_em FROM ministerio_metas WHERE id = ${id}`);
  return rows[0] ? metaDoBanco(rows[0]) : null;
}

/**
 * Metas do ministério: as em andamento primeiro (prazo mais perto antes), depois as cumpridas (mais recentes antes).
 * Null se o ministério não existe ou a pessoa não é dele nem da liderança.
 */
export async function listarMetas(tx: Transacao, ministerioId: string): Promise<ListaMetasMinisterio | null> {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !(a.dele || a.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(sql`
    SELECT id, ministerio_id, titulo, total, feitos, prazo, concluida_em, criado_em FROM ministerio_metas
    WHERE ministerio_id = ${ministerioId}
    ORDER BY (concluida_em IS NULL) DESC, prazo ASC NULLS LAST, concluida_em DESC NULLS LAST, criado_em, id`);
  return { lideranca: a.lideranca, itens: rows.map(metaDoBanco) };
}

/** Quem recebe o aviso de meta cumprida: as pessoas do ministério e quem o lidera, menos quem marcou. */
export async function quemAvisarDaMeta(tx: Transacao, ministerioId: string): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(sql`
    SELECT DISTINCT m.usuario_id AS id FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id
    WHERE mm.ministerio_id = ${ministerioId} AND m.usuario_id IS NOT NULL AND m.usuario_id <> mgb_usuario_atual()
    UNION SELECT lider_id FROM ministerios WHERE id = ${ministerioId} AND lider_id IS NOT NULL AND lider_id <> mgb_usuario_atual()`);
  return rows.map((r) => r.id);
}
