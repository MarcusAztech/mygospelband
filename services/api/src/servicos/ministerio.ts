import type { Culto, Musica } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import {
  cultos, escalas, indisponibilidades, membros, musicas, repertorioItens, repertorios, usuarios,
} from '../db/esquema/index.js';

/**
 * Cultos da igreja no período, com escala e repertório. Usado pela rota REST e pelo MCP.
 * Precisa rodar dentro de comContexto com a igreja definida (o RLS filtra o resto).
 */
export async function listarCultos(tx: Transacao, de: Date, ate: Date): Promise<Culto[]> {
  const lista = await tx.select().from(cultos)
    .where(and(gte(cultos.data, de), lte(cultos.data, ate)))
    .orderBy(asc(cultos.data));
  if (lista.length === 0) return [];
  const ids = lista.map((c) => c.id);

  const escala = await tx.select({
    id: escalas.id, cultoId: escalas.cultoId, membroId: escalas.membroId, usuarioId: membros.usuarioId,
    nome: usuarios.nome, funcao: escalas.funcao, tom: escalas.tom, confirmacao: escalas.confirmacao,
    dataCulto: cultos.data,
  })
    .from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(inArray(escalas.cultoId, ids))
    .orderBy(asc(escalas.criadoEm));

  const membrosEscalados = [...new Set(escala.map((e) => e.membroId))];
  const indisp = membrosEscalados.length === 0 ? [] : await tx.select().from(indisponibilidades)
    .where(inArray(indisponibilidades.membroId, membrosEscalados));
  const estaIndisponivel = (membroId: string, data: Date) =>
    indisp.some((i) => i.membroId === membroId && i.inicio <= data && data <= i.fim);

  const itens = await tx.select({
    cultoId: repertorios.cultoId, musicaId: repertorioItens.musicaId, titulo: musicas.titulo,
    tom: repertorioItens.tom, ordem: repertorioItens.ordem,
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(musicas, eq(musicas.id, repertorioItens.musicaId))
    .where(inArray(repertorios.cultoId, ids))
    .orderBy(asc(repertorioItens.ordem));

  return lista.map((c) => ({
    id: c.id,
    data: c.data.toISOString(),
    local: c.local,
    escala: escala.filter((e) => e.cultoId === c.id).map(({ cultoId: _c, dataCulto, ...e }) => ({
      ...e, indisponivel: estaIndisponivel(e.membroId, dataCulto),
    })),
    repertorio: itens.filter((i) => i.cultoId === c.id).map(({ cultoId: _c, ...i }) => i),
  }));
}

/** Catálogo que a igreja enxerga: público ("Nosso" e "Da comunidade") mais o "Da igreja". */
export async function listarMusicasDaIgreja(tx: Transacao, igrejaId: string, limite: number): Promise<Musica[]> {
  return tx.select({
    id: musicas.id, titulo: musicas.titulo, autores: musicas.autores, camada: musicas.camada,
    tomOriginal: musicas.tomOriginal, bpm: musicas.bpm,
  })
    .from(musicas)
    .where(or(isNull(musicas.igrejaId), eq(musicas.igrejaId, igrejaId)))
    .orderBy(asc(musicas.titulo))
    .limit(limite);
}
