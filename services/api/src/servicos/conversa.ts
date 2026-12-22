import type { MensagemConversa, ResumoConversa } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

const POR_PAGINA = 50;

type Linha = { id: string; texto: string; apagada_em: unknown; autor_id: string | null; nome: string | null; avatar: string | null; criado_em: Date | string };

/** A conta pode abrir a conversa deste ministério? (é do ministério ou da liderança). */
export async function podeConversar(tx: Transacao, ministerioId: string): Promise<boolean> {
  const { rows } = await tx.execute<{ ok: boolean }>(sql`SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AND mgb_na_conversa(${ministerioId}) AS ok`);
  return rows[0]?.ok === true;
}

function montar(l: Linha, eu: { usuarioId: string; lideranca: boolean }): MensagemConversa {
  const apagada = l.apagada_em !== null;
  const minha = l.autor_id === eu.usuarioId;
  return {
    id: l.id, texto: apagada ? null : l.texto, apagada,
    autor: l.autor_id && l.nome !== null ? { id: l.autor_id, nome: l.nome, avatar: l.avatar } : null,
    minha, podeApagar: !apagada && (minha || eu.lideranca), criadoEm: new Date(l.criado_em).toISOString(),
  };
}

/**
 * Página da conversa, da mais velha para a mais nova. Os ids são UUID v7 (crescem com o tempo),
 * então servem de cursor: `antes` traz as anteriores, `depois` as que chegaram (para o app ir buscando).
 */
export async function lerConversa(tx: Transacao, ministerioId: string, eu: { usuarioId: string; lideranca: boolean }, o: { antes?: string; depois?: string } = {}) {
  const filtro = o.depois ? sql`AND c.id > ${o.depois}::uuid` : o.antes ? sql`AND c.id < ${o.antes}::uuid` : sql``;
  const ordem = o.depois ? sql`c.id ASC` : sql`c.id DESC`;
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.autor_id, u.nome, u.avatar, c.criado_em
    FROM conversa_mensagens c LEFT JOIN usuarios u ON u.id = c.autor_id
    WHERE c.ministerio_id = ${ministerioId} ${filtro} ORDER BY ${ordem} LIMIT ${POR_PAGINA + 1}`);
  const temMais = rows.length > POR_PAGINA;
  const pagina = rows.slice(0, POR_PAGINA);
  if (!o.depois) pagina.reverse();
  return { itens: pagina.map((l) => montar(l, eu)), antes: !o.depois && temMais ? pagina[0]!.id : null };
}

export async function umaMensagem(tx: Transacao, id: string, eu: { usuarioId: string; lideranca: boolean }) {
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.autor_id, u.nome, u.avatar, c.criado_em
    FROM conversa_mensagens c LEFT JOIN usuarios u ON u.id = c.autor_id WHERE c.id = ${id}`);
  return rows[0] ? montar(rows[0], eu) : null;
}

/** As conversas que a conta pode abrir nesta igreja, com a última mensagem (as com conversa recente primeiro). */
export async function listarConversas(tx: Transacao): Promise<ResumoConversa[]> {
  const { rows } = await tx.execute<{ id: string; nome: string; texto: string | null; apagada_em: unknown; autor: string | null; criado_em: Date | string | null }>(sql`
    SELECT mi.id, mi.nome, u.texto, u.apagada_em, u.autor, u.criado_em
    FROM ministerios mi
    LEFT JOIN LATERAL (SELECT c.texto, c.apagada_em, us.nome AS autor, c.criado_em FROM conversa_mensagens c
      LEFT JOIN usuarios us ON us.id = c.autor_id WHERE c.ministerio_id = mi.id ORDER BY c.id DESC LIMIT 1) u ON true
    WHERE mgb_na_conversa(mi.id)
    ORDER BY u.criado_em DESC NULLS LAST, mi.nome`);
  return rows.map((r) => ({
    ministerioId: r.id, ministerio: r.nome,
    ultima: r.criado_em ? { texto: r.apagada_em !== null ? null : r.texto, autor: r.autor, criadoEm: new Date(r.criado_em).toISOString() } : null,
  }));
}
