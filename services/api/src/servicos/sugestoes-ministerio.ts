import type { ListaSugestoesMinisterio, SugestoesNovas } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

/** Quem pode ler todas as sugestões do ministério: liderança da igreja ou quem lidera o ministério. */
export async function cuidaDasSugestoes(tx: Transacao, ministerioId: string): Promise<boolean> {
  const r = await tx.execute<{ pode: boolean }>(sql`
    SELECT EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
      OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ${ministerioId} AND mi.lider_id = mgb_usuario_atual()) AS pode`);
  return !!r.rows[0]?.pode;
}

/** Sugestões do ministério que quem pediu pode ver (a RLS filtra): não lidas primeiro, depois as mais novas. Até 100. */
export async function listarSugestoes(tx: Transacao, ministerioId: string): Promise<ListaSugestoesMinisterio | null> {
  const [mi] = (await tx.execute<{ id: string }>(sql`SELECT id FROM ministerios WHERE id = ${ministerioId}`)).rows;
  if (!mi) return null;
  const linhas = (await tx.execute<{ id: string; texto: string; autor_id: string | null; nome: string | null; lida_em: Date | string | null; criado_em: Date | string }>(sql`
    SELECT s.id, s.texto, s.autor_id, u.nome, s.lida_em, s.criado_em
    FROM ministerio_sugestoes s LEFT JOIN usuarios u ON u.id = s.autor_id
    WHERE s.ministerio_id = ${ministerioId}
    ORDER BY (s.lida_em IS NULL) DESC, s.criado_em DESC, s.id DESC LIMIT 100`)).rows;
  const [eu] = (await tx.execute<{ id: string }>(sql`SELECT mgb_usuario_atual() AS id`)).rows;
  const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
  const itens = linhas.map((l) => ({
    id: l.id, ministerioId, texto: l.texto,
    autor: l.autor_id ? { id: l.autor_id, nome: l.nome ?? 'Alguém' } : null,
    minha: !!l.autor_id && l.autor_id === eu?.id,
    lidaEm: iso(l.lida_em), criadoEm: iso(l.criado_em)!,
  }));
  return { todas: await cuidaDasSugestoes(tx, ministerioId), naoLidas: itens.filter((i) => !i.lidaEm).length, itens };
}

/** Para o resumo da semana: ministérios com sugestões não lidas na caixinha (o que a liderança que pediu pode ver). */
export async function sugestoesNaoLidas(tx: Transacao): Promise<string[]> {
  const { rows } = await tx.execute<{ ministerio: string; n: number }>(sql`
    SELECT mi.nome AS ministerio, count(*)::int AS n
    FROM ministerio_sugestoes s JOIN ministerios mi ON mi.id = s.ministerio_id
    WHERE s.igreja_id = mgb_igreja_atual() AND s.lida_em IS NULL
    GROUP BY mi.nome ORDER BY count(*) DESC, mi.nome LIMIT 10`);
  return rows.map((r) => `${r.ministerio}: ${r.n} ${r.n === 1 ? 'sugestão nova' : 'sugestões novas'} na caixinha.`);
}

/** Ministérios que quem pediu lidera (igreja ou ministério) com sugestões não lidas, mais cheios primeiro. */
export async function sugestoesNovas(tx: Transacao): Promise<SugestoesNovas> {
  const { rows } = await tx.execute<{ ministerio_id: string; ministerio: string; n: number }>(sql`
    SELECT mi.id AS ministerio_id, mi.nome AS ministerio, count(*)::int AS n
    FROM ministerio_sugestoes s JOIN ministerios mi ON mi.id = s.ministerio_id
    WHERE s.igreja_id = mgb_igreja_atual() AND s.lida_em IS NULL AND mgb_lidera_ministerio(mi.id)
    GROUP BY mi.id, mi.nome ORDER BY count(*) DESC, mi.nome`);
  return { itens: rows.map((r) => ({ ministerioId: r.ministerio_id, ministerio: r.ministerio, naoLidas: r.n })) };
}
