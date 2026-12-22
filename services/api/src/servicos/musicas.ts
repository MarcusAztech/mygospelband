import { servicoDoLink, type LinkMusica, type Musica, type RelatorioMusicas, type SalvarVersao, type SituacaoMusica, type UsoMusica, type VersaoMusica, type VezesDaMusica } from '@mgb/contratos';
import { and, asc, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { sugestoesDasMusicas } from './sugestoes-musica.js';
import { cultos, membros, musicas, musicasIgreja, musicaVersoes, publicacoes, repertorioItens, repertorios, usuarios } from '../db/esquema/index.js';

/** Catálogo público ("Nosso" e "Da comunidade"), sem login. */
export async function listarMusicasPublicas(banco: Banco, limite: number): Promise<Musica[]> {
  return comContexto(banco, {}, (tx) => buscar(tx, and(isNull(musicas.igrejaId), isNull(musicas.retiradaEm))!, limite, { publico: true }));
}

/** Catálogo que a igreja enxerga: o público mais o "Da igreja", com as versões que ela cadastrou.
 * A cópia pública do que a própria igreja publicou fica de fora: ela já vê a original. */
export async function listarMusicasDaIgreja(tx: Transacao, igrejaId: string, limite: number): Promise<Musica[]> {
  return buscar(tx, and(isNull(musicas.retiradaEm), or(isNull(musicas.igrejaId), eq(musicas.igrejaId, igrejaId)),
    sql`not exists (select 1 from ${publicacoes} p where p.musica_publica_id = ${musicas.id} and p.igreja_id = ${igrejaId} and p.musica_id is not null)`)!, limite, { daIgrejaAntes: true });
}

export async function buscarMusica(tx: Transacao, id: string): Promise<Musica | null> {
  return (await buscar(tx, eq(musicas.id, id), 1))[0] ?? null;
}

/** `daIgrejaAntes`: com o catálogo grande, o limite corta o público e nunca o banco da igreja. */
async function buscar(tx: Transacao, filtro: SQL, limite: number, { daIgrejaAntes = false, publico = false } = {}): Promise<Musica[]> {
  const lista = await tx.select({
    id: musicas.id, titulo: musicas.titulo, autores: musicas.autores, camada: musicas.camada,
    tomOriginal: musicas.tomOriginal, bpm: musicas.bpm, temas: musicas.temas, origemDeclarada: musicas.origemDeclarada,
  }).from(musicas).where(filtro).orderBy(...(daIgrejaAntes ? [sql`${musicas.igrejaId} is null`] : []), asc(musicas.titulo)).limit(limite);
  if (lista.length === 0) return [];
  // O RLS só devolve as versões da igreja do contexto e as de referência; as da igreja vêm primeiro.
  const versoes = await tx.select().from(musicaVersoes)
    .where(inArray(musicaVersoes.musicaId, lista.map((m) => m.id)))
    .orderBy(sql`${musicaVersoes.igrejaId} is null`, desc(musicaVersoes.principal), asc(musicaVersoes.nome));
  const porMusica = Map.groupBy(versoes, (v) => v.musicaId);
  const usos = publico ? null : await usoDasMusicas(tx, lista.map((m) => m.id));
  const sugestoes = publico ? null : await sugestoesDasMusicas(tx, lista.map((m) => m.id));
  const tons = publico ? null : await tonsDeQuemCanta(tx, lista.map((m) => m.id));
  const situacoes = publico ? null : await situacaoDasMusicas(tx, lista.map((m) => m.id));
  return lista.map((m) => ({
    ...m, versoes: (porMusica.get(m.id) ?? []).map(paraVersao), ...(usos ? { uso: usos.get(m.id) ?? SEM_USO } : {}),
    ...(sugestoes ? { sugestao: sugestoes.get(m.id) ?? null } : {}),
    ...(tons ? { tons: tons.get(m.id) ?? [] } : {}),
    ...(situacoes ? { situacao: situacoes.get(m.id) ?? null } : {}),
  }));
}

/** O RLS só devolve as da igreja do contexto. */
async function situacaoDasMusicas(tx: Transacao, ids: string[]): Promise<Map<string, SituacaoMusica | null>> {
  const linhas = await tx.select({ id: musicasIgreja.musicaOrigemId, situacao: musicasIgreja.situacao }).from(musicasIgreja).where(inArray(musicasIgreja.musicaOrigemId, ids));
  return new Map(linhas.map((l) => [l.id, l.situacao]));
}

export async function definirSituacao(tx: Transacao, igrejaId: string, musicaId: string, situacao: SituacaoMusica | null): Promise<void> {
  await tx.insert(musicasIgreja).values({ igrejaId, musicaOrigemId: musicaId, situacao })
    .onConflictDoUpdate({ target: [musicasIgreja.igrejaId, musicasIgreja.musicaOrigemId], set: { situacao } });
}

const SEM_USO: UsoMusica = { ultimaVez: null, ultimoTom: null, proximaVez: null, vezesRecentes: 0 };

/** Resume os repertórios de culto e evento. O RLS só devolve os da igreja do contexto. */
async function usoDasMusicas(tx: Transacao, ids: string[]): Promise<Map<string, UsoMusica>> {
  const passado = sql`${cultos.data} <= now()`;
  const linhas = await tx.select({
    musicaId: repertorioItens.musicaId,
    ultimaVez: sql<string | null>`max(${cultos.data}) filter (where ${passado})`,
    ultimoTom: sql<string | null>`(array_agg(${repertorioItens.tom} order by ${cultos.data} desc, ${repertorioItens.ordem}) filter (where ${passado}))[1]`,
    proximaVez: sql<string | null>`min(${cultos.data}) filter (where ${cultos.data} > now())`,
    vezesRecentes: sql<number>`(count(distinct ${cultos.id}) filter (where ${passado} and ${cultos.data} > now() - interval '180 days'))::int`,
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(cultos, eq(cultos.id, repertorios.cultoId))
    .where(and(inArray(repertorioItens.musicaId, ids), ne(cultos.tipo, 'ensaio')))
    .groupBy(repertorioItens.musicaId);
  const iso = (d: string | null) => (d ? new Date(d).toISOString() : null);
  return new Map(linhas.map(({ musicaId, ...u }) => [musicaId, { ...u, ultimaVez: iso(u.ultimaVez), proximaVez: iso(u.proximaVez) }]));
}

/** O que a igreja tocou nos últimos dias. Inclui música que já saiu do catálogo: ela foi tocada. */
export async function relatorioMusicas(tx: Transacao, igrejaId: string, dias: number, agora = new Date()): Promise<RelatorioMusicas> {
  const de = new Date(agora.getTime() - dias * 86_400_000);
  const noPeriodo = and(eq(cultos.igrejaId, igrejaId), gte(cultos.data, de), lte(cultos.data, agora), ne(cultos.tipo, 'ensaio'));
  const vezes = countDistinct(cultos.id);
  const linhas = await tx.select({
    musicaId: musicas.id, titulo: musicas.titulo, autores: musicas.autores, origemDeclarada: musicas.origemDeclarada, vezes,
    ultimaVez: sql<string>`max(${cultos.data})`,
    ultimoTom: sql<string | null>`(array_agg(${repertorioItens.tom} order by ${cultos.data} desc, ${repertorioItens.ordem}))[1]`,
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(cultos, eq(cultos.id, repertorios.cultoId))
    .innerJoin(musicas, eq(musicas.id, repertorioItens.musicaId))
    .where(noPeriodo).groupBy(musicas.id).orderBy(desc(vezes), asc(musicas.titulo));
  const [total] = await tx.select({ n: countDistinct(cultos.id) })
    .from(cultos)
    .innerJoin(repertorios, eq(repertorios.cultoId, cultos.id))
    .innerJoin(repertorioItens, eq(repertorioItens.repertorioId, repertorios.id))
    .where(noPeriodo);
  return {
    de: de.toISOString(), ate: agora.toISOString(), cultos: total?.n ?? 0,
    musicas: linhas.map((l) => ({ ...l, ultimaVez: new Date(l.ultimaVez).toISOString() })),
  };
}

/** Cada vez que a música entrou num culto ou evento, marcados inclusive. */
export async function vezesDaMusica(tx: Transacao, musicaId: string, limite = 100): Promise<VezesDaMusica['itens']> {
  const linhas = await tx.select({
    cultoId: cultos.id, data: cultos.data, titulo: cultos.titulo, tom: repertorioItens.tom, tomDaVersao: musicaVersoes.tom,
    versao: musicaVersoes.nome, canta: usuarios.nome,
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(cultos, eq(cultos.id, repertorios.cultoId))
    .leftJoin(musicaVersoes, eq(musicaVersoes.id, repertorioItens.versaoId))
    .leftJoin(membros, eq(membros.id, repertorioItens.cantaId))
    .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(repertorioItens.musicaId, musicaId), ne(cultos.tipo, 'ensaio')))
    .orderBy(desc(cultos.data), asc(repertorioItens.ordem)).limit(limite);
  return linhas.map(({ tomDaVersao, ...l }) => ({ ...l, data: l.data.toISOString(), tom: l.tom ?? tomDaVersao, canta: l.canta?.split(' ')[0] ?? null }));
}

/** O tom mais novo de cada pessoa em cada música, contando os cultos já marcados. */
async function tonsDeQuemCanta(tx: Transacao, ids: string[]): Promise<Map<string, { membroId: string; tom: string }[]>> {
  const linhas = await tx.selectDistinctOn([repertorioItens.musicaId, repertorioItens.cantaId], {
    musicaId: repertorioItens.musicaId, membroId: repertorioItens.cantaId, tom: repertorioItens.tom,
  })
    .from(repertorioItens)
    .innerJoin(repertorios, eq(repertorios.id, repertorioItens.repertorioId))
    .innerJoin(cultos, eq(cultos.id, repertorios.cultoId))
    .where(and(inArray(repertorioItens.musicaId, ids), isNotNull(repertorioItens.cantaId), isNotNull(repertorioItens.tom)))
    .orderBy(repertorioItens.musicaId, repertorioItens.cantaId, desc(cultos.data), asc(repertorioItens.ordem));
  const mapa = new Map<string, { membroId: string; tom: string }[]>();
  for (const l of linhas) mapa.set(l.musicaId, [...(mapa.get(l.musicaId) ?? []), { membroId: l.membroId!, tom: l.tom! }]);
  return mapa;
}

function paraVersao(v: typeof musicaVersoes.$inferSelect): VersaoMusica {
  const { igrejaId, musicaId: _m, melodia: _n, criadoEm: _c, alteradoEm: _a, ...resto } = v;
  return { ...resto, daIgreja: igrejaId !== null };
}

const comServico = (links: string[]): LinkMusica[] =>
  [...new Set(links)].map((url) => ({ url, servico: servicoDoLink(url) ?? 'outro' }));

type DadosVersao = z.output<typeof SalvarVersao>;

/**
 * Cria (sem versaoId) ou altera uma versão. Sempre sobra exatamente uma principal por música:
 * a primeira nasce principal e, ao marcar outra, a anterior deixa de ser.
 * Devolve nulo se a versão a alterar não existe nesta música.
 */
export async function salvarVersao(tx: Transacao, igrejaId: string, musicaId: string, dados: DadosVersao, versaoId?: string): Promise<string | null> {
  const desta = and(eq(musicaVersoes.igrejaId, igrejaId), eq(musicaVersoes.musicaId, musicaId));
  // Dois cadastros ao mesmo tempo na mesma música não podem disputar a principal: um espera o outro.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${igrejaId + musicaId}, 0))`);
  const existentes = await tx.select({ id: musicaVersoes.id, principal: musicaVersoes.principal }).from(musicaVersoes).where(desta);
  const atual = existentes.find((v) => v.id === versaoId);
  if (versaoId && !atual) return null;
  const principal = dados.principal || atual?.principal || existentes.length === 0;
  if (principal && !atual?.principal) await tx.update(musicaVersoes).set({ principal: false }).where(and(desta, eq(musicaVersoes.principal, true)));
  const valores = { ...dados, links: comServico(dados.links), principal };
  if (atual) {
    await tx.update(musicaVersoes).set(valores).where(eq(musicaVersoes.id, atual.id));
    return atual.id;
  }
  const [nova] = await tx.insert(musicaVersoes).values({ ...valores, igrejaId, musicaId }).returning({ id: musicaVersoes.id });
  return nova!.id;
}

/** Apaga a versão; se era a principal, a mais antiga que sobrou assume. */
export async function apagarVersao(tx: Transacao, igrejaId: string, musicaId: string, versaoId: string): Promise<boolean> {
  const [apagada] = await tx.delete(musicaVersoes)
    .where(and(eq(musicaVersoes.id, versaoId), eq(musicaVersoes.musicaId, musicaId))).returning();
  if (!apagada) return false;
  if (apagada.principal) {
    const [proxima] = await tx.select({ id: musicaVersoes.id }).from(musicaVersoes)
      .where(and(eq(musicaVersoes.igrejaId, igrejaId), eq(musicaVersoes.musicaId, musicaId))).orderBy(asc(musicaVersoes.criadoEm)).limit(1);
    if (proxima) await tx.update(musicaVersoes).set({ principal: true }).where(eq(musicaVersoes.id, proxima.id));
  }
  return true;
}

/** Põe e tira momentos do culto nas músicas da igreja. Devolve as que mudaram, sem repetir. */
export async function marcarMomentos(tx: Transacao, igrejaId: string, mudancas: { tema: string; por: string[]; tirar: string[] }[]): Promise<string[]> {
  const mudaram = new Set<string>();
  for (const { tema, por, tirar } of mudancas) {
    const tem = sql`${tema} = any(${musicas.temas})`;
    const daIgreja = (ids: string[]) => and(eq(musicas.igrejaId, igrejaId), inArray(musicas.id, ids));
    const postas = por.length ? await tx.update(musicas).set({ temas: sql`array_append(${musicas.temas}, ${tema}::text)` })
      .where(and(daIgreja(por), sql`not ${tem}`)).returning({ id: musicas.id }) : [];
    const tiradas = tirar.length ? await tx.update(musicas).set({ temas: sql`array_remove(${musicas.temas}, ${tema}::text)` })
      .where(and(daIgreja(tirar), tem)).returning({ id: musicas.id }) : [];
    for (const { id } of [...postas, ...tiradas]) mudaram.add(id);
  }
  return [...mudaram];
}
