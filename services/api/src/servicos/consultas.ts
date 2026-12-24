import type { Eu } from '@mgb/contratos';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { igrejas, membros, usuarios } from '../db/esquema/index.js';

/**
 * Consultas usadas tanto pela API REST quanto pelo MCP, para os dois nunca divergirem.
 * Toda consulta passa por comContexto, então o RLS vale igual nos dois caminhos.
 */

/** O app diz no `Accept-Language` em que idioma está; guardado para os avisos e e-mails saírem nele. */
export async function guardarIdioma(banco: Banco, usuarioId: string, acceptLanguage: string | undefined): Promise<void> {
  const idioma = acceptLanguage?.slice(0, 2).toLowerCase();
  if (idioma !== 'pt' && idioma !== 'es' && idioma !== 'en') return;
  await comContexto(banco, { usuarioId }, (tx) => tx.update(usuarios).set({ idioma }).where(and(eq(usuarios.id, usuarioId), ne(usuarios.idioma, idioma))));
}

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
    ministerios: sql<string[]>`coalesce((SELECT array_agg(mi.nome ORDER BY mi.nome) FROM ministerio_membros mm
      JOIN ministerios mi ON mi.id = mm.ministerio_id WHERE mm.membro_id = ${membros.id}), '{}')`,
  })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(eq(membros.igrejaId, igrejaId))
    .orderBy(asc(usuarios.nome));
}
