import { juntarConvidados, type ConvidadoAnterior } from '@mgb/contratos';
import { and, eq, gte, isNull } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas } from '../db/esquema/index.js';

/** Convidados de fora que tocaram na igreja nos últimos `dias` (até 30). Roda dentro de comContexto da liderança. */
export async function listarConvidados(tx: Transacao, dias: number, agora = new Date()): Promise<ConvidadoAnterior[]> {
  const linhas = await tx.select({
    nome: escalas.convidadoNome, contato: escalas.convidadoContato, funcao: escalas.funcao, data: cultos.data, confirmacao: escalas.confirmacao,
  }).from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(isNull(escalas.membroId), gte(cultos.data, new Date(agora.getTime() - dias * 86_400_000))));
  return juntarConvidados(linhas.flatMap((l) => (l.nome ? [{ ...l, nome: l.nome, recusou: l.confirmacao === 'recusado' }] : []))).slice(0, 30);
}
