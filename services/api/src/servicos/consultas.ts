import type { Eu, Musica } from '@mgb/contratos';
import { asc, eq, isNull } from 'drizzle-orm';
import { comContexto, type Banco } from '../db/cliente.js';
import { igrejas, membros, musicas, usuarios } from '../db/esquema/index.js';

/**
 * Consultas usadas tanto pela API REST quanto pelo MCP, para os dois nunca divergirem.
 * Toda consulta passa por comContexto, então o RLS vale igual nos dois caminhos.
 */

export async function listarMusicasPublicas(banco: Banco, limite: number): Promise<Musica[]> {
  return comContexto(banco, {}, (tx) =>
    tx.select({
      id: musicas.id,
      titulo: musicas.titulo,
      autores: musicas.autores,
      camada: musicas.camada,
      tomOriginal: musicas.tomOriginal,
      bpm: musicas.bpm,
    })
      .from(musicas)
      .where(isNull(musicas.igrejaId))
      .orderBy(asc(musicas.titulo))
      .limit(limite));
}

export async function buscarEu(banco: Banco, usuarioId: string): Promise<Eu> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const [usuario] = await tx.select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
      .from(usuarios).where(eq(usuarios.id, usuarioId));
    const lista = await tx.select({ id: igrejas.id, nome: igrejas.nome, papel: membros.papel, cor: igrejas.cor })
      .from(membros)
      .innerJoin(igrejas, eq(igrejas.id, membros.igrejaId))
      .where(eq(membros.usuarioId, usuarioId))
      .orderBy(igrejas.nome);
    return { usuario: usuario!, igrejas: lista };
  });
}
