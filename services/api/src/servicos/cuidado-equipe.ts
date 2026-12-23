import { cuidadoDaEquipe, DIAS_PAUSA, type CuidadoEquipe, type DadosPessoa, type PausaPessoa, type PausasMinisterio } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';

type Confirmacao = DadosPessoa['escalas'][number]['confirmacao'];

/** Duas funções no mesmo encontro contam uma vez só; recusa só se recusou todas. */
type EscalaLida = { data: Date; confirmacao: Confirmacao; presente: boolean | null };
function juntarPorEncontro(es: EscalaLida[]) {
  const por = new Map<number, EscalaLida>();
  for (const e of es) {
    const ja = por.get(e.data.getTime());
    if (!ja || ja.confirmacao === 'recusado' || (ja.confirmacao === 'pendente' && e.confirmacao === 'confirmado')) por.set(e.data.getTime(), e);
    else if (ja.presente == null && e.presente != null) por.set(e.data.getTime(), { ...ja, presente: e.presente });
  }
  return [...por.values()];
}

type Linha = { membro_id: string; usuario_id: string | null; nome: string | null; avatar: string | null; entrou_em: Date | string;
  datas: (string | null)[] | null; confirmacoes: (string | null)[] | null; presencas: (boolean | null)[] | null; pausa_ate: string | null; min_por_mes: number | null };

/**
 * Quem precisa de atenção num ministério: parado, recusando seguido, confirmando e faltando, puxado demais, ou abaixo do "quero tocar mais" no mês.
 * Olha 90 dias para trás e 60 para frente; ignora rascunho. Quem está de pausa (não pode por 7+ dias cobrindo hoje) só aparece se estiver puxado. Roda dentro de comContexto. Nulo = ministério não existe.
 */
export async function cuidadoDoMinisterio(tx: Transacao, ministerioId: string, agora = new Date()): Promise<CuidadoEquipe | null> {
  const { rows: existe } = await tx.execute(sql`SELECT 1 FROM ministerios WHERE id = ${ministerioId}`);
  if (!existe.length) return null;
  const { rows } = await tx.execute<Linha>(sql`
    SELECT mm.membro_id, m.usuario_id, u.nome, u.avatar, mm.criado_em AS entrou_em, m.min_por_mes,
      array_agg((extract(epoch FROM c.data) * 1000)::bigint::text ORDER BY c.data DESC) FILTER (WHERE c.id IS NOT NULL) AS datas,
      array_agg(e.confirmacao::text ORDER BY c.data DESC) FILTER (WHERE c.id IS NOT NULL) AS confirmacoes,
      array_agg(e.presente ORDER BY c.data DESC) FILTER (WHERE c.id IS NOT NULL) AS presencas,
      (SELECT (extract(epoch FROM max(i.fim)) * 1000)::bigint::text FROM indisponibilidades i
        WHERE i.membro_id = mm.membro_id AND i.recorrencia IS NULL AND i.inicio <= ${agora} AND i.fim > ${agora}
          AND i.fim - i.inicio >= ${`${DIAS_PAUSA} days`}::interval) AS pausa_ate
    FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id LEFT JOIN usuarios u ON u.id = m.usuario_id
    LEFT JOIN escalas e ON e.membro_id = mm.membro_id AND NOT e.rascunho
    LEFT JOIN cultos c ON c.id = e.culto_id AND c.ministerio_id = mm.ministerio_id
      AND c.data BETWEEN ${new Date(agora.getTime() - 90 * 86_400_000)} AND ${new Date(agora.getTime() + 60 * 86_400_000)}
    WHERE mm.ministerio_id = ${ministerioId}
    GROUP BY mm.membro_id, m.usuario_id, u.nome, u.avatar, mm.criado_em, m.min_por_mes`);
  const pessoas: DadosPessoa[] = rows.map((r) => ({
    membroId: r.membro_id, usuarioId: r.usuario_id, nome: r.nome ?? 'Conta removida', avatar: r.avatar, entrouEm: new Date(r.entrou_em),
    pausaAte: r.pausa_ate ? new Date(Number(r.pausa_ate)) : null, minPorMes: r.min_por_mes,
    escalas: juntarPorEncontro((r.datas ?? []).map((d, i) => ({ data: new Date(Number(d)), confirmacao: (r.confirmacoes?.[i] ?? 'pendente') as Confirmacao, presente: r.presencas?.[i] ?? null }))),
  }));
  return { ministerioId, ...cuidadoDaEquipe(pessoas, agora) };
}

/** Quem do ministério está de pausa (não pode por 7+ dias cobrindo agora) e quem entra numa nos próximos 30 dias. Nulo = ministério não existe. */
export async function pausasDoMinisterio(tx: Transacao, ministerioId: string, agora = new Date()): Promise<PausasMinisterio | null> {
  const { rows: existe } = await tx.execute(sql`SELECT 1 FROM ministerios WHERE id = ${ministerioId}`);
  if (!existe.length) return null;
  const { rows } = await tx.execute<{ membro_id: string; nome: string | null; avatar: string | null; de: string; ate: string; agora: boolean }>(sql`
    WITH p AS (
      SELECT mm.membro_id, u.nome, u.avatar, i.inicio, i.fim, i.inicio <= ${agora} AS agora
      FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id LEFT JOIN usuarios u ON u.id = m.usuario_id
      JOIN indisponibilidades i ON i.membro_id = mm.membro_id AND i.recorrencia IS NULL AND i.fim > ${agora}
        AND i.inicio <= ${new Date(agora.getTime() + 30 * 86_400_000)} AND i.fim - i.inicio >= ${`${DIAS_PAUSA} days`}::interval
      WHERE mm.ministerio_id = ${ministerioId})
    SELECT DISTINCT ON (membro_id, agora) membro_id, nome, avatar, agora,
      (extract(epoch FROM inicio) * 1000)::bigint::text AS de, (extract(epoch FROM fim) * 1000)::bigint::text AS ate
    FROM p ORDER BY membro_id, agora, CASE WHEN agora THEN -extract(epoch FROM fim) ELSE extract(epoch FROM inicio) END`);
  const montar = (r: (typeof rows)[number]): PausaPessoa => ({
    membroId: r.membro_id, nome: r.nome ?? 'Conta removida', avatar: r.avatar,
    de: new Date(Number(r.de)).toISOString(), ate: new Date(Number(r.ate)).toISOString(),
  });
  const agoraLista = rows.filter((r) => r.agora).map(montar).sort((a, b) => a.ate.localeCompare(b.ate));
  const emPausa = new Set(agoraLista.map((p) => p.membroId));
  // Quem já está de pausa não aparece de novo em "vem" (a próxima costuma ser a continuação).
  const vem = rows.filter((r) => !r.agora && !emPausa.has(r.membro_id)).map(montar).sort((a, b) => a.de.localeCompare(b.de));
  return { agora: agoraLista, vem };
}
