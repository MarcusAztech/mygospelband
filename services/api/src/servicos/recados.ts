import type { Recado } from '@mgb/contratos';
import { desc, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { recados, usuarios } from '../db/esquema/index.js';

/** Mural da igreja: fixados primeiro, depois do mais novo para o mais velho. Roda dentro de comContexto. */
export async function listarRecados(tx: Transacao, limite = 30): Promise<Recado[]> {
  const linhas = await tx.select({
    id: recados.id, texto: recados.texto, fixado: recados.fixado, criadoEm: recados.criadoEm,
    nome: usuarios.nome, avatar: usuarios.avatar,
  }).from(recados)
    .leftJoin(usuarios, eq(usuarios.id, recados.autorId))
    .orderBy(desc(recados.fixado), desc(recados.criadoEm))
    .limit(limite);
  return linhas.map((l) => ({
    id: l.id, texto: l.texto, fixado: l.fixado, criadoEm: l.criadoEm.toISOString(),
    autor: l.nome === null ? null : { nome: l.nome, avatar: l.avatar },
  }));
}
