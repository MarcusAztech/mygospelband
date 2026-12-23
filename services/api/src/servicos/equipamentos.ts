import { proximaRevisao, type AtencaoDosMinisterios, type Equipamento, type ListaEquipamentos } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { somarDias } from '../conteudo/dia.js';
import type { Transacao } from '../db/cliente.js';

type Linha = { id: string; ministerio_id: string; nome: string; quantidade: number; estado: Equipamento['estado']; nota: string | null;
  devolver_ate: string | null; revisar_cada_meses: number | null; revisado_em: string | null; quem: string | null; alterado_em: Date | string };
const doBanco = (l: Linha): Equipamento => ({
  id: l.id, ministerioId: l.ministerio_id, nome: l.nome, quantidade: l.quantidade, estado: l.estado, nota: l.nota,
  devolverAte: l.devolver_ate ? String(l.devolver_ate).slice(0, 10) : null,
  revisarCadaMeses: l.revisar_cada_meses, revisadoEm: l.revisado_em ? String(l.revisado_em).slice(0, 10) : null,
  revisarEm: proximaRevisao(l.revisado_em ? String(l.revisado_em).slice(0, 10) : null, l.revisar_cada_meses),
  alteradoPor: l.quem ? l.quem.split(' ')[0]! : null, alteradoEm: new Date(l.alterado_em).toISOString(),
});
const SELECAO = sql`SELECT e.id, e.ministerio_id, e.nome, e.quantidade, e.estado, e.nota, e.devolver_ate::text AS devolver_ate, e.revisar_cada_meses, e.revisado_em::text AS revisado_em, u.nome AS quem, e.alterado_em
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
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  return {
    lideranca: a.lideranca, comProblema: itens.filter((i) => i.estado === 'defeito' || i.estado === 'conserto').length,
    atrasados: itens.filter((i) => i.estado === 'emprestado' && i.devolverAte !== null && i.devolverAte < hoje).length,
    revisaoVencida: itens.filter((i) => i.revisarEm !== null && i.revisarEm <= hoje).length, itens,
  };
}

/**
 * Para o resumo da semana: equipamentos com defeito ou em conserto, emprestados que já deviam ter voltado (ou voltam em até 2 dias)
 * e com a revisão vencida, por ministério (o que quem pediu pode ver). Até 10.
 */
export async function equipamentosComProblema(tx: Transacao, agora: Date = new Date()): Promise<string[]> {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  const { rows } = await tx.execute<{ ministerio: string; nome: string; estado: string; nota: string | null; devolver: string | null; revisar: string | null }>(sql`
    SELECT mi.nome AS ministerio, e.nome, e.estado, e.nota, e.devolver_ate::text AS devolver, x.revisar::text AS revisar
    FROM ministerio_equipamentos e JOIN ministerios mi ON mi.id = e.ministerio_id
      CROSS JOIN LATERAL (SELECT (e.revisado_em + make_interval(months => e.revisar_cada_meses))::date AS revisar) x
    WHERE e.igreja_id = mgb_igreja_atual() AND (e.estado IN ('defeito', 'conserto')
      OR (e.estado = 'emprestado' AND e.devolver_ate IS NOT NULL AND e.devolver_ate <= ${hoje}::date + 2)
      OR x.revisar <= ${hoje}::date)
    ORDER BY array_position(ARRAY['defeito','emprestado','conserto'], e.estado), e.devolver_ate, x.revisar, e.alterado_em, mi.nome LIMIT 10`);
  const dia = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return rows.map((r) => {
    if (r.estado === 'ok' || (r.estado === 'emprestado' && !(r.devolver && r.devolver <= somarDias(hoje, 2)))) {
      return `${r.ministerio}: ${r.nome} com a revisão vencida desde ${dia(r.revisar!)}.`;
    }
    if (r.estado === 'emprestado') {
      const quando = r.devolver! < hoje ? `devia ter voltado em ${dia(r.devolver!)}` : r.devolver === hoje ? 'volta hoje' : `volta em ${dia(r.devolver!)}`;
      return `${r.ministerio}: ${r.nome} emprestado${r.nota ? ` (${r.nota})` : ''}, ${quando}.`;
    }
    return `${r.ministerio}: ${r.nome} ${r.estado === 'defeito' ? 'com defeito' : 'em conserto'}${r.nota ? ` (${r.nota})` : ''}.`;
  });
}

/** Por ministério (só os com algo): sugestões não lidas e pedidos de compra esperando (de quem lidera) e equipamentos com problema (que a pessoa vê). */
export async function atencaoDosMinisterios(tx: Transacao): Promise<AtencaoDosMinisterios> {
  const { rows } = await tx.execute<{ ministerio_id: string; sugestoes: number; equipamentos: number; compras: number }>(sql`
    SELECT mi.id AS ministerio_id,
      CASE WHEN mgb_lidera_ministerio(mi.id) THEN (SELECT count(*)::int FROM ministerio_sugestoes s WHERE s.ministerio_id = mi.id AND s.lida_em IS NULL) ELSE 0 END AS sugestoes,
      (SELECT count(*)::int FROM ministerio_equipamentos e WHERE e.ministerio_id = mi.id AND e.estado IN ('defeito', 'conserto')) AS equipamentos,
      CASE WHEN mgb_lidera_ministerio(mi.id) THEN (SELECT count(*)::int FROM ministerio_compras c WHERE c.ministerio_id = mi.id AND c.estado = 'pedido') ELSE 0 END AS compras
    FROM ministerios mi WHERE mi.igreja_id = mgb_igreja_atual()`);
  return { itens: rows.filter((r) => r.sugestoes || r.equipamentos || r.compras)
    .map((r) => ({ ministerioId: r.ministerio_id, sugestoesNaoLidas: r.sugestoes, equipamentosComProblema: r.equipamentos, comprasEsperando: r.compras })) };
}
