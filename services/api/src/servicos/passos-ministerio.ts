import type { ListaPassosMinisterio, PassoMinisterio, PassosDasPessoas } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { acessoAoMinisterio } from './metas-ministerio.js';

type Linha = { id: string; ministerio_id: string; titulo: string; ordem: number; feito: boolean; quantos: number };

/**
 * Primeiros passos do ministério, na ordem, com o que quem pediu já fez. A liderança vê também quantas pessoas fizeram cada um.
 * Null se o ministério não existe ou a pessoa não é dele nem da liderança.
 */
export async function listarPassos(tx: Transacao, ministerioId: string): Promise<ListaPassosMinisterio | null> {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !(a.dele || a.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(sql`
    SELECT p.id, p.ministerio_id, p.titulo, p.ordem,
      EXISTS (SELECT 1 FROM ministerio_passos_feitos f WHERE f.passo_id = p.id AND f.usuario_id = mgb_usuario_atual()) AS feito,
      (SELECT count(*)::int FROM ministerio_passos_feitos f WHERE f.passo_id = p.id) AS quantos
    FROM ministerio_passos p WHERE p.ministerio_id = ${ministerioId}
    ORDER BY p.ordem, p.criado_em`);
  return {
    lideranca: a.lideranca, doMinisterio: a.dele,
    itens: rows.map((l): PassoMinisterio => ({
      id: l.id, ministerioId: l.ministerio_id, titulo: l.titulo, ordem: l.ordem, feito: l.feito,
      quantosFizeram: a.lideranca ? l.quantos : null,
    })),
  };
}

/** Para a liderança: cada pessoa do ministério (com conta) e quantos passos já fez, quem fez menos primeiro. Null se não lidera. */
export async function passosDasPessoas(tx: Transacao, ministerioId: string): Promise<PassosDasPessoas | null> {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !a.lideranca) return null;
  const { rows: [t] } = await tx.execute<{ total: number }>(sql`
    SELECT count(*)::int AS total FROM ministerio_passos WHERE ministerio_id = ${ministerioId}`);
  const { rows } = await tx.execute<{ usuario_id: string; nome: string; feitos: number }>(sql`
    SELECT DISTINCT u.id AS usuario_id, u.nome,
      (SELECT count(*)::int FROM ministerio_passos_feitos f WHERE f.ministerio_id = ${ministerioId} AND f.usuario_id = u.id) AS feitos
    FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id JOIN usuarios u ON u.id = m.usuario_id
    WHERE mm.ministerio_id = ${ministerioId}`);
  return {
    total: t?.total ?? 0,
    itens: rows.map((r) => ({ usuarioId: r.usuario_id, nome: r.nome, feitos: r.feitos }))
      .sort((x, y) => x.feitos - y.feitos || x.nome.localeCompare(y.nome, 'pt-BR')),
  };
}
