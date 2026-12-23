import { DIAS_PEDIDO_ORACAO, type ListaPedidosOracao, type PedidoOracao } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Banco, Transacao } from '../db/cliente.js';

type Linha = { id: string; ministerio_id: string; texto: string; autor_id: string; nome: string | null; so_lideranca: boolean;
  respondido_em: Date | string | null; criado_em: Date | string; oraram: number; eu: boolean; meu: boolean };
const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
const doBanco = (l: Linha): PedidoOracao => ({
  id: l.id, ministerioId: l.ministerio_id, texto: l.texto, autor: { id: l.autor_id, nome: l.nome ?? 'Alguém' }, meu: l.meu,
  soLideranca: l.so_lideranca, respondidoEm: iso(l.respondido_em), criadoEm: iso(l.criado_em)!, oraram: l.oraram, eu: l.eu,
});

/** Um pedido (se quem pediu pode ver). */
export async function lerPedidoOracao(tx: Transacao, id: string): Promise<PedidoOracao | null> {
  const { rows } = await tx.execute<Linha>(sql`
    SELECT p.id, p.ministerio_id, p.texto, p.autor_id, u.nome, p.so_lideranca, p.respondido_em, p.criado_em,
      (SELECT count(*)::int FROM oracoes_feitas o WHERE o.pedido_id = p.id) AS oraram,
      EXISTS (SELECT 1 FROM oracoes_feitas o WHERE o.pedido_id = p.id AND o.usuario_id = mgb_usuario_atual()) AS eu,
      p.autor_id = mgb_usuario_atual() AS meu
    FROM pedidos_oracao p LEFT JOIN usuarios u ON u.id = p.autor_id WHERE p.id = ${id}`);
  return rows[0] ? doBanco(rows[0]) : null;
}

/**
 * Pedidos de oração do ministério dos últimos dias (a RLS decide quem vê cada um): os que ainda esperam primeiro,
 * depois os respondidos, dos mais novos para os mais velhos. Até 50. Null se o ministério não existe ou a pessoa não é dele.
 */
export async function listarPedidosOracao(tx: Transacao, ministerioId: string): Promise<ListaPedidosOracao | null> {
  const { rows: [acesso] } = await tx.execute<{ existe: boolean; dele: boolean; lideranca: boolean }>(sql`
    SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AS existe,
      mgb_na_conversa(${ministerioId}) AS dele, mgb_lidera_ministerio(${ministerioId}) AS lideranca`);
  if (!acesso?.existe || !(acesso.dele || acesso.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(sql`
    SELECT p.id, p.ministerio_id, p.texto, p.autor_id, u.nome, p.so_lideranca, p.respondido_em, p.criado_em,
      (SELECT count(*)::int FROM oracoes_feitas o WHERE o.pedido_id = p.id) AS oraram,
      EXISTS (SELECT 1 FROM oracoes_feitas o WHERE o.pedido_id = p.id AND o.usuario_id = mgb_usuario_atual()) AS eu,
      p.autor_id = mgb_usuario_atual() AS meu
    FROM pedidos_oracao p LEFT JOIN usuarios u ON u.id = p.autor_id
    WHERE p.ministerio_id = ${ministerioId} AND p.criado_em > now() - make_interval(days => ${DIAS_PEDIDO_ORACAO})
    ORDER BY (p.respondido_em IS NULL) DESC, p.criado_em DESC, p.id DESC LIMIT 50`);
  return { lideranca: acesso.lideranca, itens: rows.map(doBanco) };
}

/** Passado o prazo em que aparecem na lista, os pedidos são apagados de verdade. Devolve quantos. Roda junto dos avisos. */
export async function apagarOracoesAntigas(banco: Banco): Promise<number> {
  const { rows } = await banco.execute<{ n: number }>(sql`SELECT mgb_apagar_oracoes_antigas(${DIAS_PEDIDO_ORACAO}) AS n`);
  return rows[0]!.n;
}
