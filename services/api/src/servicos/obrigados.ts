import type { ListaObrigados, Obrigado, ObrigadosParaMim } from '@mgb/contratos';
import { sql, type SQL } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { acessoAoMinisterio } from './metas-ministerio.js';

type Linha = { id: string; ministerio_id: string; ministerio: string; de_id: string | null; de: string | null; para_id: string; para: string;
  texto: string; culto_id: string | null; culto_dia: string | null; culto_tipo: string | null; culto_titulo: string | null;
  visto_em: Date | string | null; criado_em: Date | string; eu: string | null };
const primeiro = (n: string | null) => (n ? n.split(' ')[0]! : null);
const TIPO: Record<string, string> = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' };
const doBanco = (l: Linha): Obrigado => ({
  id: l.id, ministerioId: l.ministerio_id, de: primeiro(l.de), para: primeiro(l.para) ?? 'alguém', paraId: l.para_id, texto: l.texto,
  encontro: l.culto_id && l.culto_dia ? { id: l.culto_id, dia: l.culto_dia, titulo: l.culto_titulo || TIPO[l.culto_tipo ?? ''] || 'Encontro' } : null,
  meu: !!l.eu && l.de_id === l.eu, paraMim: !!l.eu && l.para_id === l.eu, criadoEm: new Date(l.criado_em).toISOString(),
});
const consulta = (onde: SQL, limite: number) => sql`
  SELECT o.id, o.ministerio_id, mi.nome AS ministerio, o.de_id, d.nome AS de, o.para_id, p.nome AS para, o.texto, o.culto_id,
    to_char(c.data AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS culto_dia, c.tipo::text AS culto_tipo, c.titulo AS culto_titulo,
    o.visto_em, o.criado_em, mgb_usuario_atual() AS eu
  FROM ministerio_obrigados o JOIN ministerios mi ON mi.id = o.ministerio_id
    LEFT JOIN usuarios d ON d.id = o.de_id JOIN usuarios p ON p.id = o.para_id LEFT JOIN cultos c ON c.id = o.culto_id
  WHERE ${onde} ORDER BY o.criado_em DESC, o.id LIMIT ${limite}`;

export async function lerObrigado(tx: Transacao, id: string): Promise<Obrigado | null> {
  const { rows } = await tx.execute<Linha>(consulta(sql`o.id = ${id}`, 1));
  return rows[0] ? doBanco(rows[0]) : null;
}

/** Obrigados do ministério nos últimos 60 dias (até 50). Null se a pessoa não é do ministério nem da liderança. */
export async function listarObrigados(tx: Transacao, ministerioId: string): Promise<ListaObrigados | null> {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !(a.dele || a.lideranca)) return null;
  const { rows } = await tx.execute<Linha>(consulta(sql`o.ministerio_id = ${ministerioId} AND o.criado_em > now() - interval '60 days'`, 50));
  return { lideranca: a.lideranca, itens: rows.map(doBanco) };
}

/** Obrigados que a pessoa recebeu nos últimos 30 dias, em todos os ministérios da igreja (até 20). */
export async function obrigadosParaMim(tx: Transacao): Promise<ObrigadosParaMim> {
  const { rows } = await tx.execute<Linha>(consulta(sql`o.igreja_id = mgb_igreja_atual() AND o.para_id = mgb_usuario_atual()
    AND o.criado_em > now() - interval '30 days'`, 20));
  const itens = rows.map((l) => ({ ...doBanco(l), ministerio: l.ministerio, visto: l.visto_em !== null }));
  return { naoVistos: itens.filter((i) => !i.visto).length, itens };
}

/** Para o resumo da semana: obrigados dos últimos 7 dias nos ministérios que a pessoa lidera, por ministério. */
export async function obrigadosDaSemana(tx: Transacao): Promise<string[]> {
  const { rows } = await tx.execute<{ ministerio: string; n: number; pessoas: number }>(sql`
    SELECT mi.nome AS ministerio, count(*)::int AS n, count(DISTINCT o.para_id)::int AS pessoas
    FROM ministerio_obrigados o JOIN ministerios mi ON mi.id = o.ministerio_id
    WHERE o.igreja_id = mgb_igreja_atual() AND o.criado_em > now() - interval '7 days' AND mgb_lidera_ministerio(mi.id)
    GROUP BY mi.nome ORDER BY count(*) DESC, mi.nome LIMIT 10`);
  return rows.map((r) => `${r.ministerio}: ${r.n === 1 ? '1 obrigado' : `${r.n} obrigados`} para ${r.pessoas === 1 ? '1 pessoa' : `${r.pessoas} pessoas`} 💛`);
}
