import type { Eu } from '@mgb/contratos';
import { asc, eq } from 'drizzle-orm';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { igrejas, membros, usuarios } from '../db/esquema/index.js';

/**
 * Consultas usadas tanto pela API REST quanto pelo MCP, para os dois nunca divergirem.
 * Toda consulta passa por comContexto, então o RLS vale igual nos dois caminhos.
 */

export async function buscarEu(banco: Banco, usuarioId: string): Promise<Eu> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const [usuario] = await tx.select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, avatar: usuarios.avatar, avisosEmail: usuarios.avisosEmail, aniversario: usuarios.aniversario })
      .from(usuarios).where(eq(usuarios.id, usuarioId));
    const lista = await tx.select({ id: igrejas.id, nome: igrejas.nome, papel: membros.papel, cor: igrejas.cor, instrumentos: membros.instrumentos, maxPorMes: membros.maxPorMes, minPorMes: membros.minPorMes, juntoCom: membros.juntoCom })
      .from(membros)
      .innerJoin(igrejas, eq(igrejas.id, membros.igrejaId))
      .where(eq(membros.usuarioId, usuarioId))
      .orderBy(igrejas.nome);
    return { usuario: usuario!, igrejas: lista };
  });
}

/** Pessoas da igreja com papel e instrumentos, por nome. Roda dentro de comContexto da igreja. */
export function listarMembros(tx: Transacao, igrejaId: string) {
  return tx.select({
    id: membros.id, usuarioId: membros.usuarioId, nome: usuarios.nome,
    papel: membros.papel, instrumentos: membros.instrumentos, avatar: usuarios.avatar, maxPorMes: membros.maxPorMes, minPorMes: membros.minPorMes,
  })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(eq(membros.igrejaId, igrejaId))
    .orderBy(asc(usuarios.nome));
}
