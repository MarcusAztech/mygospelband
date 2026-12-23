import { comArranjo, minhasMinistracoes, numeroNoHinario, podeMontarRepertorio, type DefinirRepertorio, type ItemRepertorio, type PapelMembro, type Repertorio } from '@mgb/contratos';
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { PAPEIS_GESTAO } from './acesso.js';
import { listarCultos } from './ministerio.js';
import { cultos, membros, musicas, musicaVersoes, repertorioItens, repertorios, usuarios } from '../db/esquema/index.js';

async function buscarItens(tx: Transacao, filtro: SQL): Promise<(ItemRepertorio & { repertorioId: string; cultoId: string | null })[]> {
  const linhas = await tx.select({
    repertorioId: repertorioItens.repertorioId, cultoId: repertorios.cultoId,
    musicaId: repertorioItens.musicaId, titulo: musicas.titulo, tom: repertorioItens.tom, ordem: repertorioItens.ordem, recado: repertorioItens.recado, arranjo: repertorioItens.arranjo, origem: musicas.origemDeclarada,
    versao: {
      id: musicaVersoes.id, nome: musicaVersoes.nome, interprete: musicaVersoes.interprete, tom: musicaVersoes.tom,
      bpm: musicaVersoes.bpm, compasso: musicaVersoes.compasso, duracaoSegundos: musicaVersoes.duracaoSegundos,
      links: musicaVersoes.links, mapa: musicaVersoes.mapa, observacoes: musicaVersoes.observacoes,
    },
    canta: { id: membros.id, nome: usuarios.nome },
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(musicas, eq(musicas.id, repertorioItens.musicaId))
    .leftJoin(musicaVersoes, eq(musicaVersoes.id, repertorioItens.versaoId))
    .leftJoin(membros, eq(membros.id, repertorioItens.cantaId))
    .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(filtro)
    .orderBy(asc(repertorioItens.ordem));
  return linhas.map(({ canta, origem, arranjo, versao, ...l }) => {
    const hino = numeroNoHinario(origem);
    // Sem a versão (foi apagada), o arranjo não tem de onde tirar o andamento: fica guardado, mas não aparece.
    const proprio = versao && arranjo?.length ? { arranjo } : {};
    return { ...l, ...proprio, versao: versao && comArranjo(versao, arranjo), canta: canta?.id && canta.nome ? { id: canta.id, nome: canta.nome } : null, ...(hino ? { hino } : {}) };
  });
}

/**
 * Repertórios de vários encontros, lidos no contexto de uma pessoa (para avisos e agenda, que rodam fora de uma requisição).
 * Passa por cada igreja da pessoa e respeita o RLS: só volta o que ela já poderia ver no app.
 */
export async function repertoriosParaUsuario(banco: Banco, usuarioId: string, cultoIds: string[]): Promise<Map<string, ItemRepertorio[]>> {
  const todos = new Map<string, ItemRepertorio[]>();
  if (!cultoIds.length) return todos;
  const minhas = await comContexto(banco, { usuarioId }, (tx) =>
    tx.select({ igrejaId: membros.igrejaId }).from(membros).where(eq(membros.usuarioId, usuarioId)));
  for (const { igrejaId } of minhas) {
    const faltam = cultoIds.filter((id) => !todos.has(id));
    if (!faltam.length) break;
    const daIgreja = await comContexto(banco, { usuarioId, igrejaId }, (tx) => itensPorCulto(tx, faltam));
    for (const [id, itens] of daIgreja) if (itens.length) todos.set(id, itens);
  }
  return todos;
}

export async function itensPorCulto(tx: Transacao, cultoIds: string[]): Promise<Map<string, ItemRepertorio[]>> {
  const mapa = new Map<string, ItemRepertorio[]>();
  for (const { repertorioId: _r, cultoId, ...item } of await buscarItens(tx, inArray(repertorios.cultoId, cultoIds))) {
    mapa.set(cultoId!, [...(mapa.get(cultoId!) ?? []), item]);
  }
  return mapa;
}

/** Prontos primeiro (por nome), depois os usados em cultos, do mais recente ao mais antigo. */
export async function listarRepertorios(tx: Transacao, limite: number, id?: string): Promise<Repertorio[]> {
  const lista = await tx.select({ id: repertorios.id, nome: repertorios.nome, cultoId: repertorios.cultoId, data: cultos.data })
    .from(repertorios)
    .leftJoin(cultos, eq(cultos.id, repertorios.cultoId))
    .where(and(
      id ? eq(repertorios.id, id) : undefined,
      // Culto com repertório vazio não serve de ponto de partida.
      id ? undefined : sql`(${repertorios.cultoId} is null or exists (select 1 from ${repertorioItens} where ${repertorioItens.repertorioId} = ${repertorios.id}))`,
    ))
    .orderBy(sql`${repertorios.cultoId} is not null`, desc(cultos.data), asc(repertorios.nome))
    .limit(limite);
  if (lista.length === 0) return [];
  const porRepertorio = Map.groupBy(await buscarItens(tx, inArray(repertorioItens.repertorioId, lista.map((r) => r.id))), (i) => i.repertorioId);
  return lista.map((r) => ({
    id: r.id, nome: r.nome, cultoId: r.cultoId, cultoData: r.data?.toISOString() ?? null,
    itens: (porRepertorio.get(r.id) ?? []).map(({ repertorioId: _r, cultoId: _c, ...i }) => i),
  }));
}

type Itens = DefinirRepertorio['itens'];

/** Confere se a igreja enxerga todas as músicas, se cada versão é da música indicada e se quem canta é da igreja. */
export async function itensValidos(tx: Transacao, itens: Itens): Promise<boolean> {
  const ids = [...new Set(itens.map((i) => i.musicaId))];
  // O RLS só devolve o que a igreja enxerga; o que é de outra igreja some aqui.
  const visiveis = ids.length ? await tx.select({ id: musicas.id }).from(musicas).where(inArray(musicas.id, ids)) : [];
  if (visiveis.length !== ids.length) return false;
  const cantores = [...new Set(itens.flatMap((i) => i.cantaId ?? []))];
  if (cantores.length && (await tx.select({ id: membros.id }).from(membros).where(inArray(membros.id, cantores))).length !== cantores.length) return false;
  const comVersao = itens.filter((i) => i.versaoId);
  if (comVersao.length === 0) return true;
  const versoes = await tx.select({ id: musicaVersoes.id, musicaId: musicaVersoes.musicaId }).from(musicaVersoes)
    .where(inArray(musicaVersoes.id, comVersao.map((i) => i.versaoId!)));
  return comVersao.every((i) => versoes.some((v) => v.id === i.versaoId && v.musicaId === i.musicaId));
}

/** Troca a lista inteira de itens do repertório, na ordem recebida. */
export async function gravarItens(tx: Transacao, igrejaId: string, repertorioId: string, itens: Itens): Promise<void> {
  await tx.delete(repertorioItens).where(eq(repertorioItens.repertorioId, repertorioId));
  if (itens.length === 0) return;
  await tx.insert(repertorioItens).values(itens.map((i, n) => ({
    igrejaId, repertorioId, musicaId: i.musicaId, versaoId: i.versaoId ?? null, tom: i.tom || null, cantaId: i.cantaId ?? null, recado: i.recado || null,
    arranjo: i.versaoId && i.arranjo?.length ? i.arranjo : null, ordem: n + 1,
  })));
}

/** Liderança ou quem ministra neste encontro. */
export async function podeMontar(tx: Transacao, ctx: { usuarioId: string; papel: PapelMembro }, data: Date, cultoId: string) {
  if (PAPEIS_GESTAO.includes(ctx.papel)) return true;
  const culto = (await listarCultos(tx, data, data)).find((x) => x.id === cultoId);
  return !!culto && podeMontarRepertorio(culto, ctx.usuarioId, false);
}

/** Próximos 60 dias em que a pessoa ministra. */
export async function ministracoesDe(tx: Transacao, usuarioId: string, agora = new Date()) {
  return minhasMinistracoes(await listarCultos(tx, agora, new Date(agora.getTime() + 60 * 86_400_000)), usuarioId, agora);
}
