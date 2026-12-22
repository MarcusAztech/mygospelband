import { coberturaDoMinisterio, type CoberturaMinisterio, type Vaga } from '@mgb/contratos';
import { and, eq, gte, lte, ne, notInArray } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, ministerioMembros, ministerios, usuarios } from '../db/esquema/index.js';

/**
 * Quem cobre cada função do ministério e onde não há reserva. Conta as escalas publicadas dos últimos dias, sem recusa.
 * Roda dentro de comContexto (liderança). Nulo = ministério não existe.
 */
export async function coberturaDoMinisterioNoBanco(tx: Transacao, ministerioId: string, dias: number, agora = new Date()): Promise<CoberturaMinisterio | null> {
  const [m] = await tx.select({ id: ministerios.id, vagas: ministerios.vagas }).from(ministerios).where(eq(ministerios.id, ministerioId));
  if (!m) return null;
  const gente = await tx.select({ membroId: membros.id, nome: usuarios.nome, avatar: usuarios.avatar, instrumentos: ministerioMembros.instrumentos })
    .from(ministerioMembros).innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(eq(ministerioMembros.ministerioId, m.id));
  const dentro = gente.map((g) => g.membroId);
  const daIgreja = await tx.select({ membroId: membros.id, nome: usuarios.nome, avatar: usuarios.avatar, instrumentos: membros.instrumentos })
    .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(dentro.length ? notInArray(membros.id, dentro) : undefined);
  const desde = new Date(agora.getTime() - dias * 86_400_000);
  const linhas = await tx.select({ membroId: escalas.membroId, funcao: escalas.funcao, aprendiz: escalas.aprendiz })
    .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(cultos.ministerioId, m.id), gte(cultos.data, desde), lte(cultos.data, agora),
      eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado')));
  const funcoes = coberturaDoMinisterio({
    vagas: (m.vagas ?? []) as Vaga[],
    membros: gente.map((g) => ({ ...g, instrumentos: g.instrumentos as string[] })),
    daIgreja: daIgreja.map((g) => ({ ...g, instrumentos: (g.instrumentos ?? []) as string[] })),
    escalas: linhas.flatMap((l) => (l.membroId ? [{ membroId: l.membroId, funcao: l.funcao, aprendiz: l.aprendiz }] : [])),
  });
  return { ministerioId: m.id, dias, funcoes };
}
