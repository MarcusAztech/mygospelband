import type { PapelMembro } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { comContexto, type Banco, type Contexto } from '../db/cliente.js';
import { membros } from '../db/esquema/index.js';

/** Papel do usuário na igreja, ou null se não é membro. */
export async function papelNaIgreja(banco: Banco, usuarioId: string, igrejaId: string): Promise<PapelMembro | null> {
  const [linha] = await comContexto(banco, { usuarioId, igrejaId }, (tx) =>
    tx.select({ papel: membros.papel }).from(membros)
      .where(and(eq(membros.usuarioId, usuarioId), eq(membros.igrejaId, igrejaId))));
  return linha?.papel ?? null;
}

export const PAPEIS_GESTAO: PapelMembro[] = ['lider', 'admin'];

/**
 * Confere se quem pediu é membro da igreja (e, se `papeis` vier, se tem um desses papéis).
 * Responde 404 para quem não é membro, para não revelar que a igreja existe, e 403 para papel sem permissão.
 * Devolve o contexto para o RLS, ou null se já respondeu.
 */
export async function exigirIgreja(
  banco: Banco,
  req: FastifyRequest,
  res: FastifyReply,
  igrejaId: string,
  papeis?: PapelMembro[],
): Promise<(Required<Contexto> & { papel: PapelMembro }) | null> {
  const usuarioId = req.usuarioId!;
  const papel = await papelNaIgreja(banco, usuarioId, igrejaId);
  if (!papel) {
    await res.code(404).send({ erro: 'igreja_nao_encontrada', mensagem: 'Igreja não encontrada.' });
    return null;
  }
  if (papeis && !papeis.includes(papel)) {
    await res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só a liderança do ministério pode fazer isso.' });
    return null;
  }
  return { usuarioId, igrejaId, papel };
}
