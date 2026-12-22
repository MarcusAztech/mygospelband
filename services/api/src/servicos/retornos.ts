import { janelaDeRetorno, resumirNotas, DIAS_PARA_CONTAR, type MeuRetorno, type NotaEncontro, type RetornosDoEncontro } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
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
