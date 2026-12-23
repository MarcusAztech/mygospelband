import type { ListaPassosMinisterio, PassoMinisterio, PassosDasPessoas, PassosPendentes } from '@mgb/contratos';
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

/** Para o Hoje: nos ministérios de que a pessoa faz parte, o próximo primeiro passo que falta (e quantos fez de quantos). */
export async function meusPassosPendentes(tx: Transacao): Promise<PassosPendentes> {
  const { rows } = await tx.execute<{ ministerio_id: string; ministerio: string; passo_id: string; titulo: string; feitos: number; total: number }>(sql`
    WITH meus AS (
      SELECT DISTINCT mm.ministerio_id FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id
      WHERE m.usuario_id = mgb_usuario_atual() AND m.igreja_id = mgb_igreja_atual()
    ), passos AS (
      SELECT p.id, p.ministerio_id, p.titulo, p.ordem, p.criado_em,
        EXISTS (SELECT 1 FROM ministerio_passos_feitos f WHERE f.passo_id = p.id AND f.usuario_id = mgb_usuario_atual()) AS feito
      FROM ministerio_passos p JOIN meus ON meus.ministerio_id = p.ministerio_id
    )
    SELECT DISTINCT ON (ps.ministerio_id) ps.ministerio_id, mi.nome AS ministerio, ps.id AS passo_id, ps.titulo,
      (SELECT count(*)::int FROM passos x WHERE x.ministerio_id = ps.ministerio_id AND x.feito) AS feitos,
      (SELECT count(*)::int FROM passos x WHERE x.ministerio_id = ps.ministerio_id) AS total
    FROM passos ps JOIN ministerios mi ON mi.id = ps.ministerio_id
    WHERE NOT ps.feito
    ORDER BY ps.ministerio_id, ps.ordem, ps.criado_em`);
  return {
    itens: rows.map((r) => ({ ministerioId: r.ministerio_id, ministerio: r.ministerio, feitos: r.feitos, total: r.total, proximo: { id: r.passo_id, titulo: r.titulo } }))
      .sort((a, b) => a.ministerio.localeCompare(b.ministerio, 'pt-BR')),
  };
}

/** Para o resumo da semana da liderança: nos ministérios que a pessoa lidera, quem ainda não fez todos os primeiros passos. Até 10. */
export async function passosDaSemana(tx: Transacao): Promise<string[]> {
  const { rows } = await tx.execute<{ ministerio: string; faltam: number; pessoas: number; nomes: string[] }>(sql`
    WITH min AS (
      SELECT mi.id, mi.nome, (SELECT count(*)::int FROM ministerio_passos p WHERE p.ministerio_id = mi.id) AS total
      FROM ministerios mi WHERE mi.igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(mi.id)
    ), gente AS (
      SELECT DISTINCT min.id AS ministerio_id, min.total, u.id AS usuario_id, u.nome,
        (SELECT count(*)::int FROM ministerio_passos_feitos f WHERE f.ministerio_id = min.id AND f.usuario_id = u.id) AS feitos
      FROM min JOIN ministerio_membros mm ON mm.ministerio_id = min.id JOIN membros m ON m.id = mm.membro_id JOIN usuarios u ON u.id = m.usuario_id
      WHERE min.total > 0
    )
    SELECT min.nome AS ministerio, count(*) FILTER (WHERE g.feitos < g.total)::int AS faltam, count(*)::int AS pessoas,
      (array_agg(split_part(g.nome, ' ', 1) ORDER BY g.feitos, g.nome) FILTER (WHERE g.feitos < g.total))[1:3] AS nomes
    FROM gente g JOIN min ON min.id = g.ministerio_id
    GROUP BY min.nome HAVING count(*) FILTER (WHERE g.feitos < g.total) > 0
    ORDER BY min.nome LIMIT 10`);
  return rows.map((r) => {
    const mais = r.faltam > r.nomes.length ? ` e mais ${r.faltam - r.nomes.length}` : '';
    return `${r.ministerio}: ${r.faltam} de ${r.pessoas} ainda não ${r.faltam === 1 ? 'fez' : 'fizeram'} todos os primeiros passos (${r.nomes.join(', ')}${mais}).`;
  });
}
