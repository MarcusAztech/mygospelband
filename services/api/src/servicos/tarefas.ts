import { podeMarcarTarefa, type MinhaTarefa, type TarefaCulto } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { tarefasCulto } from '../db/esquema/index.js';

type Linha = {
  id: string; texto: string; ordem: number; responsavel_id: string | null; resp_nome: string | null; resp_avatar: string | null;
  feita_em: Date | string | null; feita_por_nome: string | null;
};

const colunas = sql`t.id, t.texto, t.ordem, t.responsavel_id, r.nome AS resp_nome, r.avatar AS resp_avatar,
  t.feita_em, f.nome AS feita_por_nome`;

function montar(l: Linha, possoMarcar: boolean): TarefaCulto {
  return {
    id: l.id, texto: l.texto, ordem: l.ordem,
    responsavel: l.responsavel_id && l.resp_nome !== null ? { id: l.responsavel_id, nome: l.resp_nome, avatar: l.resp_avatar } : null,
    feita: l.feita_em !== null, feitaPor: l.feita_em !== null ? l.feita_por_nome : null, possoMarcar,
  };
}

/** Quem está na escala do encontro (sem contar quem recusou). */
export async function estaNaEscala(tx: Transacao, cultoId: string, usuarioId: string): Promise<boolean> {
  const { rows } = await tx.execute<{ ok: boolean }>(sql`SELECT EXISTS (SELECT 1 FROM escalas e JOIN membros m ON m.id = e.membro_id
    WHERE e.culto_id = ${cultoId} AND m.usuario_id = ${usuarioId} AND e.confirmacao <> 'recusado') AS ok`);
  return rows[0]?.ok === true;
}

/** Tarefas do encontro na ordem; null quando o encontro não é desta igreja. Roda dentro de comContexto. */
export async function listarTarefas(tx: Transacao, cultoId: string, eu: { usuarioId: string; lideranca: boolean }): Promise<TarefaCulto[] | null> {
  const { rows: culto } = await tx.execute<{ id: string }>(sql`SELECT id FROM cultos WHERE id = ${cultoId}`);
  if (culto.length === 0) return null;
  const naEscala = await estaNaEscala(tx, cultoId, eu.usuarioId);
  const { rows } = await tx.execute<Linha>(sql`SELECT ${colunas} FROM tarefas_culto t
    LEFT JOIN usuarios r ON r.id = t.responsavel_id LEFT JOIN usuarios f ON f.id = t.feita_por
    WHERE t.culto_id = ${cultoId} ORDER BY t.ordem, t.criado_em`);
  return rows.map((l) => montar(l, podeMarcarTarefa({ responsavelId: l.responsavel_id }, { ...eu, naEscala })));
}

/**
 * Minhas tarefas dos encontros que ainda vão acontecer (até 14 dias): as que estão no meu nome
 * e as sem responsável dos encontros em que estou na escala. As feitas vêm também, para o "desfazer".
 */
export async function minhasTarefas(tx: Transacao, usuarioId: string, agora = new Date()): Promise<MinhaTarefa[]> {
  const ate = new Date(agora.getTime() + 14 * 86_400_000);
  const desde = new Date(agora.getTime() - 3 * 3_600_000);
  const { rows } = await tx.execute<Linha & { culto_id: string; data: Date | string; titulo: string | null; tipo: string }>(sql`
    SELECT ${colunas}, c.id AS culto_id, c.data, c.titulo, c.tipo
    FROM tarefas_culto t JOIN cultos c ON c.id = t.culto_id
    LEFT JOIN usuarios r ON r.id = t.responsavel_id LEFT JOIN usuarios f ON f.id = t.feita_por
    WHERE c.data >= ${desde.toISOString()} AND c.data <= ${ate.toISOString()}
      AND (t.responsavel_id = ${usuarioId} OR (t.responsavel_id IS NULL AND EXISTS (
        SELECT 1 FROM escalas e JOIN membros m ON m.id = e.membro_id
        WHERE e.culto_id = c.id AND m.usuario_id = ${usuarioId} AND e.confirmacao <> 'recusado')))
    ORDER BY c.data, t.ordem, t.criado_em`);
  return rows.map((l) => ({
    ...montar(l, true),
    culto: { id: l.culto_id, data: new Date(l.data).toISOString(), titulo: l.titulo, tipo: l.tipo },
  }));
}

/** Copia as tarefas padrão do ministério para um encontro novo (sem responsável, na ordem). */
export async function aplicarTarefasPadrao(tx: Transacao, igrejaId: string, cultoId: string, textos: string[] | null | undefined): Promise<number> {
  const lista = (textos ?? []).filter((t) => t.trim().length >= 2).slice(0, 15);
  if (lista.length === 0) return 0;
  await tx.insert(tarefasCulto).values(lista.map((texto, ordem) => ({ igrejaId, cultoId, texto: texto.trim(), ordem })));
  return lista.length;
}
