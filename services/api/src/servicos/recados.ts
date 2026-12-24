import { juntarReacoes, type LeiturasDoRecado, type ReacaoMensagem, type Recado } from '@mgb/contratos';
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { EnviadorEmail, Mensagem as MensagemEmail } from '../auth/email.js';
import { type Banco, comContexto, type Transacao } from '../db/cliente.js';
import { igrejas, membros, ministerios, recados, recadosLidos, recadosReacoes, usuarios } from '../db/esquema/index.js';
import { mensagensDoRecado, type OpcoesAvisos } from './avisos.js';
import type { Push } from './push.js';

/**
 * Mural da igreja: fixados primeiro, depois do mais novo para o mais velho. Roda dentro de comContexto.
 * Com `euId`, diz se a conta já leu cada recado; com `lideranca`, conta quantas pessoas da igreja já leram.
 */
/** Quem o recado alcança: a igreja toda, ou só quem é do ministério dele e a liderança (mesma regra de mgb_na_conversa). */
export const alcancaOMembro = (ministerioId: unknown, membro: { id: unknown; papel: unknown }) =>
  sql`(${ministerioId}::uuid is null or ${membro.papel} in ('lider', 'admin')
    or exists (select 1 from ministerio_membros mm where mm.ministerio_id = ${ministerioId}::uuid and mm.membro_id = ${membro.id}))`;

/**
 * Mural: fixados primeiro e depois os mais novos. Com `busca` (pedaço do texto) ou `antes` (data, para ver os mais antigos),
 * a lista vai só pela data, do mais novo para o mais velho.
 */
export async function listarRecados(tx: Transacao, limite = 30, opcoes: { euId?: string; lideranca?: boolean; busca?: string; antes?: string; ministerioId?: string } = {}): Promise<Recado[]> {
  const { euId, lideranca = false, busca, antes, ministerioId } = opcoes;
  const quando = sql`coalesce(${recados.publicarEm}, ${recados.criadoEm})`;
  const filtros = [
    busca ? sql`${recados.texto} ilike ${'%' + busca.replace(/[\\%_]/g, (c) => '\\' + c) + '%'}` : undefined,
    antes ? sql`${quando} < ${new Date(antes).toISOString()}::timestamptz` : undefined,
    ministerioId ? eq(recados.ministerioId, ministerioId) : undefined,
  ].filter((f) => f !== undefined);
  const soPorData = filtros.length > 0;
  const linhas = await tx.select({
    id: recados.id, texto: recados.texto, fixado: recados.fixado, criadoEm: sql<Date>`coalesce(${recados.publicarEm}, ${recados.criadoEm})`.mapWith(recados.criadoEm),
    agendado: sql<boolean>`coalesce(${recados.publicarEm} > now(), false)`,
    nome: usuarios.nome, avatar: usuarios.avatar, ministerioId: recados.ministerioId, ministerio: ministerios.nome,
    lido: euId
      ? sql<boolean>`exists (select 1 from recados_lidos l where l.recado_id = ${recados.id} and l.usuario_id = ${euId})`
      : sql<boolean | null>`null`,
    lidos: lideranca
      ? sql<number>`(select count(*)::int from recados_lidos l join membros m on m.igreja_id = ${recados.igrejaId} and m.usuario_id = l.usuario_id
          where l.recado_id = ${recados.id} and l.usuario_id is distinct from ${recados.autorId} and ${alcancaOMembro(recados.ministerioId, { id: sql`m.id`, papel: sql`m.papel` })})`
      : sql<number | null>`null`,
    total: lideranca
      ? sql<number>`(select count(*)::int from membros m where m.igreja_id = ${recados.igrejaId} and m.usuario_id is distinct from ${recados.autorId}
          and ${alcancaOMembro(recados.ministerioId, { id: sql`m.id`, papel: sql`m.papel` })})`
      : sql<number | null>`null`,
  }).from(recados)
    .leftJoin(usuarios, eq(usuarios.id, recados.autorId))
    .leftJoin(ministerios, eq(ministerios.id, recados.ministerioId))
    .where(soPorData ? and(...filtros) : undefined)
    .orderBy(...(soPorData ? [desc(quando)] : [desc(recados.fixado), desc(quando)]))
    .limit(limite);
  const reacoes = euId ? await reacoesDosRecados(tx, linhas.map((l) => l.id), euId) : new Map<string, ReacaoMensagem[]>();
  return linhas.map((l) => ({
    id: l.id, texto: l.texto, fixado: l.fixado, criadoEm: l.criadoEm.toISOString(),
    autor: l.nome === null ? null : { nome: l.nome, avatar: l.avatar },
    ...(euId ? { lido: !!l.lido, reacoes: reacoes.get(l.id) ?? [] } : {}),
    ...(l.agendado ? { agendadoPara: l.criadoEm.toISOString() } : {}),
    ...(l.ministerioId && l.ministerio ? { ministerio: { id: l.ministerioId, nome: l.ministerio } } : {}),
    ...(lideranca ? { leituras: { lidos: l.lidos ?? 0, total: l.total ?? 0 } } : {}),
  }));
}

/** Reações dos recados, juntadas por emoji (quem reagiu, sem você em `nomes`). */
export async function reacoesDosRecados(tx: Transacao, ids: string[], euId: string): Promise<Map<string, ReacaoMensagem[]>> {
  const mapa = new Map<string, ReacaoMensagem[]>();
  if (ids.length === 0) return mapa;
  const linhas = await tx.select({ recadoId: recadosReacoes.recadoId, emoji: recadosReacoes.emoji, usuarioId: recadosReacoes.usuarioId, nome: usuarios.nome })
    .from(recadosReacoes).innerJoin(usuarios, eq(usuarios.id, recadosReacoes.usuarioId))
    .where(inArray(recadosReacoes.recadoId, ids)).orderBy(recadosReacoes.criadoEm);
  for (const id of ids) {
    const dela = linhas.filter((l) => l.recadoId === id);
    if (dela.length) mapa.set(id, juntarReacoes(dela, euId));
  }
  return mapa;
}

/** Deixa a reação, ou tira se a pessoa já tinha deixado esse emoji. Null se o recado não existe na igreja. */
export async function reagirAoRecado(tx: Transacao, igrejaId: string, usuarioId: string, recadoId: string, emoji: string): Promise<ReacaoMensagem[] | null> {
  const [r] = await tx.select({ id: recados.id }).from(recados).where(and(eq(recados.id, recadoId), eq(recados.igrejaId, igrejaId)));
  if (!r) return null;
  const tirou = await tx.delete(recadosReacoes).where(and(eq(recadosReacoes.recadoId, recadoId), eq(recadosReacoes.usuarioId, usuarioId), eq(recadosReacoes.emoji, emoji)))
    .returning({ e: recadosReacoes.emoji });
  if (tirou.length === 0) await tx.insert(recadosReacoes).values({ igrejaId, recadoId, usuarioId, emoji }).onConflictDoNothing();
  return (await reacoesDosRecados(tx, [recadoId], usuarioId)).get(recadoId) ?? [];
}

/** Marca a leitura da conta nos recados vistos. Ids de outra igreja ou já apagados são ignorados. Devolve quantos ficaram marcados agora. */
export async function marcarRecadosLidos(tx: Transacao, igrejaId: string, usuarioId: string, ids: string[]): Promise<number> {
  const validos = await tx.select({ id: recados.id }).from(recados)
    .where(and(eq(recados.igrejaId, igrejaId), inArray(recados.id, ids)));
  if (validos.length === 0) return 0;
  const novos = await tx.insert(recadosLidos)
    .values(validos.map((v) => ({ igrejaId, recadoId: v.id, usuarioId })))
    .onConflictDoNothing()
    .returning({ id: recadosLidos.recadoId });
  return novos.length;
}

/** Quem leu (do primeiro ao último) e quem da igreja ainda não leu. Só faz sentido para a liderança; a RLS esconde as leituras dos outros. Null se o recado não existe. */
export async function leiturasDoRecado(tx: Transacao, igrejaId: string, recadoId: string): Promise<LeiturasDoRecado | null> {
  const [recado] = await tx.select({ autorId: recados.autorId, ministerioId: recados.ministerioId }).from(recados).where(and(eq(recados.id, recadoId), eq(recados.igrejaId, igrejaId)));
  if (!recado) return null;
  const pessoas = await tx.select({ id: usuarios.id, nome: usuarios.nome, avatar: usuarios.avatar, lidoEm: recadosLidos.lidoEm })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .leftJoin(recadosLidos, and(eq(recadosLidos.recadoId, recadoId), eq(recadosLidos.usuarioId, membros.usuarioId)))
    .where(and(eq(membros.igrejaId, igrejaId), alcancaOMembro(recado.ministerioId, { id: membros.id, papel: membros.papel })))
    .orderBy(asc(recadosLidos.lidoEm), asc(usuarios.nome));
  const outros = pessoas.filter((p) => p.id !== recado.autorId);
  return {
    leram: outros.filter((p) => p.lidoEm).map((p) => ({ nome: p.nome, avatar: p.avatar, lidoEm: p.lidoEm!.toISOString() })),
    faltam: outros.filter((p) => !p.lidoEm).map((p) => ({ nome: p.nome, avatar: p.avatar })),
  };
}

/** O que sai quando um recado aparece para a igreja: e-mail (se pedido) e push para todo mundo da igreja, menos quem escreveu. */
export interface AvisosDoRecado { igrejaId: string; recado: Recado; mensagens: MensagemEmail[]; ids: string[] }

/** Monta os avisos de um recado já publicado (dentro de comContexto da igreja). Null se o recado não está visível. */
export async function prepararAvisosDoRecado(tx: Transacao, o: { igrejaId: string; recadoId: string; email: boolean; urlPublica: string; segredo: string }): Promise<AvisosDoRecado | null> {
  const [r] = await tx.select({ texto: recados.texto, fixado: recados.fixado, autorId: recados.autorId, ministerioId: recados.ministerioId, quando: sql<Date>`coalesce(${recados.publicarEm}, ${recados.criadoEm})`.mapWith(recados.criadoEm) })
    .from(recados).where(and(eq(recados.id, o.recadoId), eq(recados.igrejaId, o.igrejaId)));
  if (!r) return null;
  const [autor] = r.autorId ? await tx.select({ nome: usuarios.nome, avatar: usuarios.avatar }).from(usuarios).where(eq(usuarios.id, r.autorId)) : [];
  const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, o.igrejaId));
  const todos = await tx.select({ usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, avisos: usuarios.avisosEmail })
    .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, o.igrejaId), r.autorId ? ne(usuarios.id, r.autorId) : undefined,
      alcancaOMembro(r.ministerioId, { id: membros.id, papel: membros.papel })));
  const recado: Recado = { id: o.recadoId, texto: r.texto, fixado: r.fixado, criadoEm: r.quando.toISOString(), autor: autor ?? null };
  const mensagens = o.email ? mensagensDoRecado({
    igreja: igreja?.nome ?? 'sua igreja', autor: autor?.nome ?? 'A liderança', texto: r.texto,
    pessoas: todos.filter((p) => p.avisos).map(({ avisos: _, ...p }) => p), urlPublica: o.urlPublica, segredo: o.segredo,
  }) : [];
  return { igrejaId: o.igrejaId, recado, mensagens, ids: todos.map((p) => p.usuario_id) };
}

/** Manda os avisos sem esperar (falha só vai para o log). */
export function mandarAvisosDoRecado(a: AvisosDoRecado, o: { enviador: EnviadorEmail; push?: Push; log?: (msg: string, erro?: unknown) => void }): void {
  for (const m of a.mensagens) void o.enviador.enviar(m).catch((erro: unknown) => o.log?.('recado não saiu por e-mail', erro));
  if (o.push && a.ids.length) {
    const texto = a.recado.texto.replace(/\s+/g, ' ');
    void o.push.avisar(a.ids, {
      titulo: `${a.recado.fixado ? '📌 ' : ''}Recado de ${(a.recado.autor?.nome ?? 'a liderança').split(' ')[0]}`,
      corpo: texto.length > 140 ? `${texto.slice(0, 139)}…` : texto, escrito: true,
      url: `/recados?igrejaId=${a.igrejaId}`, etiqueta: `recado-${a.recado.id}`,
    }).catch((erro: unknown) => o.log?.('push do recado não saiu', erro));
  }
}

/** Na rodada de avisos: publica os recados agendados que chegaram na hora (manda push e e-mail). Devolve quantos. */
export async function rodarRecadosAgendados(banco: Banco, o: OpcoesAvisos): Promise<number> {
  const { rows } = await banco.execute<{ recado_id: string; igreja_id: string; autor_id: string | null; aviso_email: boolean }>(sql`select * from mgb_recados_a_publicar(20)`);
  for (const r of rows) {
    try {
      const a = await comContexto(banco, { usuarioId: r.autor_id ?? undefined, igrejaId: r.igreja_id }, (tx) =>
        prepararAvisosDoRecado(tx, { igrejaId: r.igreja_id, recadoId: r.recado_id, email: r.aviso_email, urlPublica: o.urlPublica, segredo: o.segredo }));
      if (a) mandarAvisosDoRecado(a, o);
    } catch (e) { o.log?.(`recado agendado ${r.recado_id} não avisou`, e); }
  }
  return rows.length;
}
