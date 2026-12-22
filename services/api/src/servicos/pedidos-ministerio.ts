import type { Instrumento, PedidoMinisterio } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

type Linha = { id: string; ministerio_id: string; ministerio: string; membro_id: string; usuario_id: string | null; nome: string; avatar: string | null;
  instrumentos: string[] | string; recado: string | null; estado: string; criado_em: Date | string; ja_participa: boolean };

const lista = (v: string[] | string): string[] => (Array.isArray(v) ? v : v.replace(/^\{|\}$/g, '').split(',').filter(Boolean));

/**
 * Pedidos que a conta pode ver (os seus; a liderança vê todos). Por padrão só os pendentes, mais velhos primeiro.
 * Roda dentro de comContexto.
 */
export async function listarPedidos(tx: Transacao, usuarioId: string, o: { todos?: boolean; ministerioId?: string } = {}): Promise<PedidoMinisterio[]> {
  const { rows } = await tx.execute<Linha>(sql`
    SELECT p.id, p.ministerio_id, mi.nome AS ministerio, p.membro_id, m.usuario_id, u.nome, u.avatar, p.instrumentos, p.recado, p.estado, p.criado_em,
      EXISTS (SELECT 1 FROM ministerio_membros mm WHERE mm.ministerio_id = p.ministerio_id AND mm.membro_id = p.membro_id) AS ja_participa
    FROM pedidos_ministerio p JOIN ministerios mi ON mi.id = p.ministerio_id JOIN membros m ON m.id = p.membro_id
    LEFT JOIN usuarios u ON u.id = m.usuario_id
    WHERE ${o.todos ? sql`true` : sql`p.estado = 'pendente'`} ${o.ministerioId ? sql`AND p.ministerio_id = ${o.ministerioId}` : sql``}
    ORDER BY p.criado_em LIMIT 200`);
  return rows.map((r) => ({
    id: r.id, ministerioId: r.ministerio_id, ministerio: r.ministerio,
    pessoa: { membroId: r.membro_id, usuarioId: r.usuario_id, nome: r.nome ?? 'Conta removida', avatar: r.avatar },
    instrumentos: lista(r.instrumentos) as Instrumento[], recado: r.recado, estado: r.estado as PedidoMinisterio['estado'],
    criadoEm: new Date(r.criado_em).toISOString(), meu: r.usuario_id === usuarioId, jaParticipa: !!r.ja_participa,
  }));
}
