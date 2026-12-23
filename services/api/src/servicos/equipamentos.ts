import type { AtencaoDosMinisterios, Equipamento, ListaEquipamentos } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

type Linha = { id: string; ministerio_id: string; nome: string; quantidade: number; estado: Equipamento['estado']; nota: string | null;
  quem: string | null; alterado_em: Date | string };
const doBanco = (l: Linha): Equipamento => ({
  id: l.id, ministerioId: l.ministerio_id, nome: l.nome, quantidade: l.quantidade, estado: l.estado, nota: l.nota,
  alteradoPor: l.quem ? l.quem.split(' ')[0]! : null, alteradoEm: new Date(l.alterado_em).toISOString(),
});
const SELECAO = sql`SELECT e.id, e.ministerio_id, e.nome, e.quantidade, e.estado, e.nota, u.nome AS quem, e.alterado_em
  FROM ministerio_equipamentos e LEFT JOIN usuarios u ON u.id = e.alterado_por`;

export async function lerEquipamento(tx: Transacao, id: string): Promise<Equipamento | null> {
  const { rows } = await tx.execute<Linha>(sql`${SELECAO} WHERE e.id = ${id}`);
  return rows[0] ? doBanco(rows[0]) : null;
}

/** Equipamentos do ministério: com defeito e em conserto primeiro, depois emprestados, depois ok; por nome. Null se não é do ministério. */
export async function listarEquipamentos(tx: Transacao, ministerioId: string): Promise<ListaEquipamentos | null> {
  const { rows: [a] } = await tx.execute<{ existe: boolean; dele: boolean; lideranca: boolean }>(sql`
    SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AS existe,
      mgb_na_conversa(${ministerioId}) AS dele, mgb_lidera_ministerio(${ministerioId}) AS lideranca`);
  if (!a?.existe || !(a.dele || a.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(sql`${SELECAO} WHERE e.ministerio_id = ${ministerioId}
    ORDER BY array_position(ARRAY['defeito','conserto','emprestado','ok'], e.estado), lower(e.nome), e.id`);
  const itens = rows.map(doBanco);
  return { lideranca: a.lideranca, comProblema: itens.filter((i) => i.estado === 'defeito' || i.estado === 'conserto').length, itens };
}

/** Para o resumo da semana: equipamentos com defeito ou em conserto, por ministério (o que quem pediu pode ver). Até 10. */
export async function equipamentosComProblema(tx: Transacao): Promise<string[]> {
  const { rows } = await tx.execute<{ ministerio: string; nome: string; estado: string; nota: string | null }>(sql`
    SELECT mi.nome AS ministerio, e.nome, e.estado, e.nota FROM ministerio_equipamentos e JOIN ministerios mi ON mi.id = e.ministerio_id
    WHERE e.igreja_id = mgb_igreja_atual() AND e.estado IN ('defeito', 'conserto')
    ORDER BY (e.estado = 'defeito') DESC, e.alterado_em, mi.nome LIMIT 10`);
  return rows.map((r) => `${r.ministerio}: ${r.nome} ${r.estado === 'defeito' ? 'com defeito' : 'em conserto'}${r.nota ? ` (${r.nota})` : ''}.`);
}

/** Por ministério (só os com algo): sugestões não lidas (de quem lidera) e equipamentos com problema (que a pessoa vê). */
export async function atencaoDosMinisterios(tx: Transacao): Promise<AtencaoDosMinisterios> {
  const { rows } = await tx.execute<{ ministerio_id: string; sugestoes: number; equipamentos: number }>(sql`
    SELECT mi.id AS ministerio_id,
      CASE WHEN mgb_lidera_ministerio(mi.id) THEN (SELECT count(*)::int FROM ministerio_sugestoes s WHERE s.ministerio_id = mi.id AND s.lida_em IS NULL) ELSE 0 END AS sugestoes,
      (SELECT count(*)::int FROM ministerio_equipamentos e WHERE e.ministerio_id = mi.id AND e.estado IN ('defeito', 'conserto')) AS equipamentos
    FROM ministerios mi WHERE mi.igreja_id = mgb_igreja_atual()`);
  return { itens: rows.filter((r) => r.sugestoes || r.equipamentos)
    .map((r) => ({ ministerioId: r.ministerio_id, sugestoesNaoLidas: r.sugestoes, equipamentosComProblema: r.equipamentos })) };
}
