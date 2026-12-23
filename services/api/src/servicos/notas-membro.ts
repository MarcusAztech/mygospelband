import type { NotaMembro } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

/** Notas da liderança sobre a pessoa, da mais nova para a mais velha. A RLS esconde as notas de quem está lendo sobre si. Roda em comContexto. */
export async function notasDoMembro(tx: Transacao, membroId: string, usuarioId: string): Promise<NotaMembro[]> {
  const { rows } = await tx.execute<{ id: string; texto: string; autor_id: string | null; nome: string | null; criado_em: Date | string }>(sql`
    SELECT n.id, n.texto, n.autor_id, u.nome, n.criado_em FROM notas_membro n LEFT JOIN usuarios u ON u.id = n.autor_id
    WHERE n.membro_id = ${membroId} ORDER BY n.id DESC LIMIT 200`);
  return rows.map((r) => ({ id: r.id, texto: r.texto, autor: r.nome, minha: r.autor_id === usuarioId, criadoEm: new Date(r.criado_em).toISOString() }));
}
