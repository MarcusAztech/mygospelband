import { frasesDoRelatorio, mesDe, type RelatorioMesMinisterio } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { listarEquipamentos } from './equipamentos.js';
import { indicadoresDoMinisterioNoBanco } from './indicadores.js';
import { passosDasPessoas } from './passos-ministerio.js';

/** Quantos meses do mês pedido até o atual (1 = o atual). Null se o mês é do futuro ou de mais de 12 meses atrás. */
export function mesesAte(mes: string, agora: Date): number | null {
  const atual = mesDe(agora);
  const n = (Number(atual.slice(0, 4)) - Number(mes.slice(0, 4))) * 12 + Number(atual.slice(5, 7)) - Number(mes.slice(5, 7)) + 1;
  return n >= 1 && n <= 12 ? n : null;
}

/** Começo do mês (AAAA-MM) e do seguinte, em Brasília (UTC-3). */
function limites(mes: string): [string, string] {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const prox = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
  return [`${mes}-01T03:00:00Z`, `${prox}-01T03:00:00Z`];
}

/**
 * Relatório do mês para a liderança. Null se o ministério não existe (ou a pessoa não o vê);
 * 'fora' se o mês é do futuro ou de mais de 12 meses atrás. Equipamentos, pedidos de compra esperando e primeiros passos mostram como estão agora.
 */
export async function relatorioDoMes(tx: Transacao, ministerioId: string, mes: string, agora = new Date()): Promise<RelatorioMesMinisterio | null | 'fora'> {
  const n = mesesAte(mes, agora);
  if (!n) return 'fora';
  const ind = await indicadoresDoMinisterioNoBanco(tx, ministerioId, Math.max(2, n), agora);
  if (!ind) return null;
  const escala = ind.meses.find((m) => m.mes === mes)!;
  const [ini, fim] = limites(mes);
  const { rows: [base] } = await tx.execute<{ nome: string; chegadas: number; entraram: string[]; cumpridas: string[]; andamento: number;
    compras: number; compras_centavos: number; esperando: number }>(sql`
    SELECT mi.nome,
      (SELECT count(*)::int FROM escalas e JOIN cultos c ON c.id = e.culto_id
        WHERE c.ministerio_id = mi.id AND c.data >= ${ini}::timestamptz AND c.data < ${fim}::timestamptz AND e.chegou_em IS NOT NULL) AS chegadas,
      coalesce((SELECT array_agg(split_part(u.nome, ' ', 1) ORDER BY mm.criado_em) FROM ministerio_membros mm
        JOIN membros m ON m.id = mm.membro_id JOIN usuarios u ON u.id = m.usuario_id
        WHERE mm.ministerio_id = mi.id AND mm.criado_em >= ${ini}::timestamptz AND mm.criado_em < ${fim}::timestamptz), '{}') AS entraram,
      coalesce((SELECT array_agg(mt.titulo ORDER BY mt.concluida_em) FROM ministerio_metas mt
        WHERE mt.ministerio_id = mi.id AND mt.concluida_em >= ${ini}::timestamptz AND mt.concluida_em < ${fim}::timestamptz), '{}') AS cumpridas,
      (SELECT count(*)::int FROM ministerio_metas mt WHERE mt.ministerio_id = mi.id AND mt.concluida_em IS NULL) AS andamento,
      (SELECT count(*)::int FROM ministerio_compras cp WHERE cp.ministerio_id = mi.id AND cp.estado = 'comprado'
        AND to_char(cp.comprado_em, 'YYYY-MM') = ${mes}) AS compras,
      (SELECT coalesce(sum(cp.valor_centavos), 0)::int FROM ministerio_compras cp WHERE cp.ministerio_id = mi.id AND cp.estado = 'comprado'
        AND to_char(cp.comprado_em, 'YYYY-MM') = ${mes}) AS compras_centavos,
      (SELECT count(*)::int FROM ministerio_compras cp WHERE cp.ministerio_id = mi.id AND cp.estado = 'pedido') AS esperando
    FROM ministerios mi WHERE mi.id = ${ministerioId}`);
  if (!base) return null;
  const eq = await listarEquipamentos(tx, ministerioId);
  const passos = await passosDasPessoas(tx, ministerioId);
  const temPassos = !!passos && passos.total > 0;
  const r = {
    ministerioId, ministerio: base.nome, mes, escala, chegadas: base.chegadas, entraram: base.entraram,
    metasCumpridas: base.cumpridas, metasEmAndamento: base.andamento,
    equipamentosComProblema: eq?.comProblema ?? 0, equipamentosAtrasados: eq?.atrasados ?? 0, equipamentosRevisao: eq?.revisaoVencida ?? 0,
    comprasNoMes: base.compras, comprasNoMesCentavos: base.compras_centavos, comprasEsperando: base.esperando,
    passosCompletos: temPassos ? passos.itens.filter((p) => p.feitos >= passos.total).length : null,
    passosPessoas: temPassos ? passos.itens.length : null,
  };
  return { ...r, frases: frasesDoRelatorio(r) };
}
