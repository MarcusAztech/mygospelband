import { janelaDeRetorno, resumirNotas, DIAS_PARA_CONTAR, type MeuRetorno, type NotaEncontro, type RetornosDoEncontro } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Banco, Transacao } from '../db/cliente.js';
import { assinar, type OpcoesAvisos } from './avisos.js';
import { cultoRetornos } from '../db/esquema/index.js';
import { estaNaEscala } from './tarefas.js';

type LinhaRetorno = { nota: number; funcionou: string | null; melhorar: string | null; alterado_em: Date | string };
const retorno = (l: LinhaRetorno) => ({ nota: l.nota as NotaEncontro, funcionou: l.funcionou, melhorar: l.melhorar, alteradoEm: new Date(l.alterado_em).toISOString() });

/** Meu retorno de um encontro e se posso dar. null quando o encontro não é desta igreja. Roda dentro de comContexto. */
export async function meuRetorno(tx: Transacao, cultoId: string, eu: { usuarioId: string; lideranca: boolean }, agora = new Date()): Promise<MeuRetorno | null> {
  const { rows: c } = await tx.execute<{ data: Date | string }>(sql`SELECT data FROM cultos WHERE id = ${cultoId}`);
  if (!c[0]) return null;
  const { rows } = await tx.execute<LinhaRetorno>(sql`SELECT nota, funcionou, melhorar, alterado_em FROM culto_retornos
    WHERE culto_id = ${cultoId} AND usuario_id = ${eu.usuarioId}`);
  const janela = janelaDeRetorno(c[0].data, agora);
  const naEscala = eu.lideranca || await estaNaEscala(tx, cultoId, eu.usuarioId);
  const motivo = !naEscala ? 'Só quem esteve na escala conta como foi.'
    : janela === 'cedo' ? 'Dá para contar como foi depois que o encontro começar.'
      : janela === 'fechada' ? `Passaram mais de ${DIAS_PARA_CONTAR} dias deste encontro.` : null;
  return { podeContar: motivo === null, motivo, retorno: rows[0] ? retorno(rows[0]) : null };
}

/** Todos os retornos do encontro com o resumo (para a liderança). */
export async function retornosDoEncontro(tx: Transacao, cultoId: string): Promise<RetornosDoEncontro | null> {
  const { rows: c } = await tx.execute<{ id: string }>(sql`SELECT id FROM cultos WHERE id = ${cultoId}`);
  if (!c[0]) return null;
  const { rows } = await tx.execute<LinhaRetorno & { usuario_id: string; nome: string; avatar: string | null }>(sql`
    SELECT r.nota, r.funcionou, r.melhorar, r.alterado_em, r.usuario_id, u.nome, u.avatar
    FROM culto_retornos r JOIN usuarios u ON u.id = r.usuario_id WHERE r.culto_id = ${cultoId} ORDER BY r.criado_em`);
  const { rows: escala } = await tx.execute<{ n: number }>(sql`SELECT count(DISTINCT m.usuario_id)::int AS n FROM escalas e
    JOIN membros m ON m.id = e.membro_id WHERE e.culto_id = ${cultoId} AND NOT e.rascunho AND e.confirmacao <> 'recusado' AND m.usuario_id IS NOT NULL`);
  const { media, contagem } = resumirNotas(rows.map((r) => r.nota));
  return {
    itens: rows.map((l) => ({ ...retorno(l), pessoa: { id: l.usuario_id, nome: l.nome, avatar: l.avatar } })),
    resumo: { responderam: rows.length, naEscala: escala[0]?.n ?? 0, media, contagem },
  };
}

/** Encontros dos últimos dias em que a pessoa tocou e ainda não contou como foi (mais recentes primeiro, até 3). */
export async function semRetorno(tx: Transacao, usuarioId: string, agora = new Date()) {
  const desde = new Date(agora.getTime() - 7 * 86_400_000);
  const { rows } = await tx.execute<{ id: string; data: Date | string; titulo: string | null; tipo: string }>(sql`
    SELECT c.id, c.data, c.titulo, c.tipo FROM cultos c
    WHERE c.data <= ${agora.toISOString()} AND c.data >= ${desde.toISOString()}
      AND EXISTS (SELECT 1 FROM escalas e JOIN membros m ON m.id = e.membro_id
        WHERE e.culto_id = c.id AND m.usuario_id = ${usuarioId} AND NOT e.rascunho AND e.confirmacao <> 'recusado')
      AND NOT EXISTS (SELECT 1 FROM culto_retornos r WHERE r.culto_id = c.id AND r.usuario_id = ${usuarioId})
    ORDER BY c.data DESC LIMIT 3`);
  return rows.map((r) => ({ cultoId: r.id, data: new Date(r.data).toISOString(), titulo: r.titulo, tipo: r.tipo }));
}

/** Para o aviso no celular depois do encontro. */
export interface PedidoDeRetorno { culto_id: string; usuario_id: string; igreja_id: string; tipo: string; titulo: string | null }

/** O que vai assinado no botão da notificação: encontro, igreja, pessoa e nota. */
export const chaveDoRetorno = (cultoId: string, igrejaId: string, usuarioId: string, nota: number) => `${cultoId}:${igrejaId}:${usuarioId}:${nota}`;

export function cargaDoPedidoDeRetorno(p: PedidoDeRetorno, segredo?: string) {
  // Responder sem abrir o app: cada botão grava a nota pelo link assinado (as duas notas mais comuns; a terceira, no app).
  const acoes = segredo ? ([3, 2] as const).map((n) => ({
    acao: `nota-${n}`, titulo: n === 3 ? '🤩 Foi demais' : '🙂 Foi bem', feito: 'Valeu por contar! Se quiser, diga no app o que dá para melhorar.',
    url: `/v1/avisos/retorno/${p.culto_id}?i=${p.igreja_id}&u=${p.usuario_id}&n=${n}&t=${encodeURIComponent(assinar(segredo, 'retorno', chaveDoRetorno(p.culto_id, p.igreja_id, p.usuario_id, n)))}`,
  })) : undefined;
  const nome = p.titulo ? `“${p.titulo}”` : p.tipo === 'ensaio' ? 'o ensaio' : p.tipo === 'evento' ? 'o evento' : 'o culto';
  return {
    titulo: `Como foi ${nome}?`,
    corpo: 'Um toque: dá para melhorar, foi bem ou foi demais. Só a liderança vê.',
    url: `/culto/${p.culto_id}?igrejaId=${p.igreja_id}`,
    etiqueta: `retorno-${p.culto_id}`,
    ...(acoes ? { acoes } : {}),
  };
}

/**
 * De 2 a 8 horas depois que o encontro começou, pede o "como foi" no celular de quem tocou e ainda não contou.
 * Uma vez por pessoa e encontro (mgb_retornos_pedir marca as linhas da escala). Devolve quantos avisos saíram.
 */
export async function rodarPedidosDeRetorno(banco: Banco, o: Pick<OpcoesAvisos, 'push' | 'limite' | 'log'> & { segredo?: string }): Promise<number> {
  if (!o.push) return 0;
  const r = await banco.execute<PedidoDeRetorno & Record<string, unknown>>(sql`select * from mgb_retornos_pedir(${o.limite ?? 50})`);
  let n = 0;
  for (const p of r.rows) {
    try { if (await o.push.avisar([p.usuario_id], cargaDoPedidoDeRetorno(p, o.segredo))) n++; } catch (e) { o.log?.('pedido de "como foi" não saiu', e); }
  }
  return n;
}

export interface NotaDoEncontro { cultoId: string; data: string; tipo: string; titulo: string | null; ministerioId: string | null; responderam: number; naEscala: number; media: number | null; melhorar: string[] }

/** Notas dos encontros de um período (para o resumo semanal da liderança). Roda dentro de comContexto como liderança. */
export async function notasDoPeriodo(tx: Transacao, desde: Date, ate: Date): Promise<NotaDoEncontro[]> {
  const { rows } = await tx.execute<{ id: string; data: Date | string; tipo: string; titulo: string | null; ministerio_id: string | null; notas: number[] | null; melhorar: string[] | null; na_escala: number }>(sql`
    SELECT c.id, c.data, c.tipo, c.titulo, c.ministerio_id,
      (SELECT array_agg(r.nota ORDER BY r.criado_em) FROM culto_retornos r WHERE r.culto_id = c.id) AS notas,
      (SELECT array_agg(r.melhorar ORDER BY r.criado_em) FROM culto_retornos r WHERE r.culto_id = c.id AND r.melhorar IS NOT NULL) AS melhorar,
      (SELECT count(DISTINCT m.usuario_id)::int FROM escalas e JOIN membros m ON m.id = e.membro_id
        WHERE e.culto_id = c.id AND NOT e.rascunho AND e.confirmacao <> 'recusado' AND m.usuario_id IS NOT NULL) AS na_escala
    FROM cultos c WHERE c.data >= ${desde.toISOString()} AND c.data < ${ate.toISOString()} ORDER BY c.data`);
  return rows.filter((r) => r.notas?.length).map((r) => ({
    cultoId: r.id, data: new Date(r.data).toISOString(), tipo: r.tipo, titulo: r.titulo, ministerioId: r.ministerio_id,
    responderam: r.notas!.length, naEscala: r.na_escala, media: resumirNotas(r.notas!).media, melhorar: (r.melhorar ?? []).slice(0, 3),
  }));
}

/** Grava (ou troca) o meu retorno se ainda posso. null = encontro não existe; { erro } = fora da janela ou fora da escala. */
export async function salvarRetorno(tx: Transacao, ctx: { usuarioId: string; igrejaId: string }, cultoId: string, lideranca: boolean,
  dados: { nota: NotaEncontro; funcionou: string | null; melhorar: string | null }) {
  const eu = { usuarioId: ctx.usuarioId, lideranca };
  const antes = await meuRetorno(tx, cultoId, eu);
  if (!antes) return null;
  if (!antes.podeContar) return { erro: antes.motivo! };
  await tx.insert(cultoRetornos).values({ igrejaId: ctx.igrejaId, cultoId, usuarioId: ctx.usuarioId, ...dados })
    .onConflictDoUpdate({ target: [cultoRetornos.cultoId, cultoRetornos.usuarioId], set: { ...dados, alteradoEm: sql`now()` } });
  return (await meuRetorno(tx, cultoId, eu))!;
}
