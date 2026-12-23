import type { ComprasEsperando, CompraMinisterio, ListaComprasMinisterio } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import type { Transacao } from '../db/cliente.js';
import { acessoAoMinisterio } from './metas-ministerio.js';

type Linha = { id: string; ministerio_id: string; item: string; quantidade: number; valor_centavos: number | null; motivo: string | null;
  estado: CompraMinisterio['estado']; pedido_por: string | null; quem_pediu: string | null; quem_decidiu: string | null;
  comprado_em: string | null; criado_em: Date | string };
const primeiro = (n: string | null) => (n ? n.split(' ')[0]! : null);
const doBanco = (l: Linha, eu: string | null): CompraMinisterio => ({
  id: l.id, ministerioId: l.ministerio_id, item: l.item, quantidade: l.quantidade, valorCentavos: l.valor_centavos, motivo: l.motivo,
  estado: l.estado, pedidoPor: primeiro(l.quem_pediu), meu: !!eu && l.pedido_por === eu, decididoPor: primeiro(l.quem_decidiu),
  compradoEm: l.comprado_em ? String(l.comprado_em).slice(0, 10) : null, criadoEm: new Date(l.criado_em).toISOString(),
});
const SELECAO = sql`SELECT c.id, c.ministerio_id, c.item, c.quantidade, c.valor_centavos, c.motivo, c.estado, c.pedido_por,
    p.nome AS quem_pediu, d.nome AS quem_decidiu, c.comprado_em::text AS comprado_em, c.criado_em
  FROM ministerio_compras c LEFT JOIN usuarios p ON p.id = c.pedido_por LEFT JOIN usuarios d ON d.id = c.decidido_por`;

async function eu(tx: Transacao): Promise<string | null> {
  const { rows: [r] } = await tx.execute<{ id: string | null }>(sql`SELECT mgb_usuario_atual() AS id`);
  return r?.id ?? null;
}

export async function lerCompra(tx: Transacao, id: string): Promise<CompraMinisterio | null> {
  const { rows } = await tx.execute<Linha>(sql`${SELECAO} WHERE c.id = ${id}`);
  return rows[0] ? doBanco(rows[0], await eu(tx)) : null;
}

/**
 * Lista de compras do ministério: pedidos e aprovados primeiro (mais antigos antes), depois comprados e recusados dos últimos 90 dias.
 * Null se o ministério não existe ou a pessoa não é dele nem da liderança.
 */
export async function listarCompras(tx: Transacao, ministerioId: string, agora = new Date()): Promise<ListaComprasMinisterio | null> {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !(a.dele || a.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(sql`${SELECAO} WHERE c.ministerio_id = ${ministerioId}
      AND (c.estado IN ('pedido', 'aprovado') OR c.alterado_em > now() - interval '90 days')
    ORDER BY array_position(ARRAY['pedido','aprovado','comprado','recusado'], c.estado), c.comprado_em DESC NULLS LAST, c.criado_em, c.id`);
  const quem = await eu(tx);
  const itens = rows.map((l) => doBanco(l, quem));
  const mes = diaLocal(agora).slice(0, 7);
  const soma = (l: CompraMinisterio[]) => l.reduce((t, c) => t + (c.valorCentavos ?? 0), 0);
  return {
    lideranca: a.lideranca, esperando: itens.filter((c) => c.estado === 'pedido').length,
    aprovadoCentavos: soma(itens.filter((c) => c.estado === 'aprovado')),
    compradoNoMesCentavos: soma(itens.filter((c) => c.estado === 'comprado' && c.compradoEm?.startsWith(mes))), itens,
  };
}

/** Quem lidera o ministério (da igreja ou do próprio), menos quem está pedindo. */
export async function liderancaDoMinisterio(tx: Transacao, ministerioId: string): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(sql`
    SELECT lider_id AS id FROM ministerios WHERE id = ${ministerioId} AND lider_id IS NOT NULL AND lider_id <> mgb_usuario_atual()
    UNION SELECT m.usuario_id FROM membros m WHERE m.igreja_id = mgb_igreja_atual() AND m.papel IN ('lider', 'admin')
      AND m.usuario_id IS NOT NULL AND m.usuario_id <> mgb_usuario_atual()`);
  return rows.map((r) => r.id);
}

/** Para o resumo da semana: pedidos de compra esperando decisão, por ministério (só os que a pessoa lidera). Até 10 frases. */
export async function comprasEsperando(tx: Transacao): Promise<string[]> {
  const { rows } = await tx.execute<{ ministerio: string; n: number; itens: string }>(sql`
    SELECT mi.nome AS ministerio, count(*)::int AS n, string_agg(c.item, ', ' ORDER BY c.criado_em) AS itens
    FROM ministerio_compras c JOIN ministerios mi ON mi.id = c.ministerio_id
    WHERE c.igreja_id = mgb_igreja_atual() AND c.estado = 'pedido' AND mgb_lidera_ministerio(c.ministerio_id)
    GROUP BY mi.nome ORDER BY count(*) DESC, mi.nome LIMIT 10`);
  return rows.map((r) => `${r.ministerio}: ${r.n === 1 ? '1 pedido de compra' : `${r.n} pedidos de compra`} esperando (${r.itens.length > 120 ? `${r.itens.slice(0, 117)}…` : r.itens}).`);
}

/** Para o Hoje: ministérios que a pessoa lidera com pedidos de compra esperando, com os primeiros itens. */
export async function comprasEsperandoPorMinisterio(tx: Transacao): Promise<ComprasEsperando> {
  const { rows } = await tx.execute<{ ministerio_id: string; ministerio: string; n: number; primeiros: string[] }>(sql`
    SELECT mi.id AS ministerio_id, mi.nome AS ministerio, count(*)::int AS n,
      (array_agg(c.item ORDER BY c.criado_em, c.id))[1:3] AS primeiros
    FROM ministerio_compras c JOIN ministerios mi ON mi.id = c.ministerio_id
    WHERE c.igreja_id = mgb_igreja_atual() AND c.estado = 'pedido' AND mgb_lidera_ministerio(mi.id)
    GROUP BY mi.id, mi.nome ORDER BY count(*) DESC, mi.nome`);
  return { itens: rows.map((r) => ({ ministerioId: r.ministerio_id, ministerio: r.ministerio, esperando: r.n, primeiros: r.primeiros })) };
}
