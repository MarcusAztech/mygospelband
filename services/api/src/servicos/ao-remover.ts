import type { AoRemoverMembro } from '@mgb/contratos';
import { and, asc, count, eq, gt, isNull, ne } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, escalasFixas, membros, ministerioMembros, ministerios, tarefasCulto, usuarios } from '../db/esquema/index.js';

/** O que some se o membro sair da igreja. Null se não existe nesta igreja (pelo contexto da transação). */
export async function aoRemoverMembro(tx: Transacao, membroId: string, agora = new Date()): Promise<AoRemoverMembro | null> {
  const [m] = await tx.select({ usuarioId: membros.usuarioId, nome: usuarios.nome }).from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(eq(membros.id, membroId));
  if (!m) return null;
  const futuras = await tx.select({ cultoId: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, funcao: escalas.funcao })
    .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(escalas.membroId, membroId), gt(cultos.data, agora), ne(escalas.confirmacao, 'recusado'), eq(escalas.rascunho, false)))
    .orderBy(asc(cultos.data));
  const mins = await tx.select({ nome: ministerios.nome }).from(ministerioMembros)
    .innerJoin(ministerios, eq(ministerios.id, ministerioMembros.ministerioId))
    .where(eq(ministerioMembros.membroId, membroId)).orderBy(asc(ministerios.nome));
  const [fixos] = await tx.select({ n: count() }).from(escalasFixas).where(eq(escalasFixas.membroId, membroId));
  const [tarefas] = await tx.select({ n: count() }).from(tarefasCulto).innerJoin(cultos, eq(cultos.id, tarefasCulto.cultoId))
    .where(and(eq(tarefasCulto.responsavelId, m.usuarioId), gt(cultos.data, agora), isNull(tarefasCulto.feitaEm)));
  return {
    nome: m.nome,
    escalasFuturas: futuras.map((e) => ({ ...e, data: e.data.toISOString() })),
    ministerios: mins.map((x) => x.nome),
    lugaresFixos: Number(fixos?.n ?? 0),
    tarefas: Number(tarefas?.n ?? 0),
  };
}
