import { chamaAEscala, type Denuncia, type MinhaEnqueteFechada, resultadoDaEnquete, type EnqueteDaMensagem, type EnqueteSemMeuVoto, juntarReacoes, juntarVotos, type MencaoConversa, type MensagemSalva, type MensagemConversa, mencionados, type ReacaoMensagem, type ResumoConversa } from '@mgb/contratos';
import { and, desc, eq, sql } from 'drizzle-orm';
import { type Banco, comContexto, type Transacao } from '../db/cliente.js';
import { auditoria, conversaEnquetes, conversaMensagens, ministerios } from '../db/esquema/index.js';
import type { OpcoesAvisos } from './avisos.js';

const POR_PAGINA = 50;
/** Quem eu silenciei não aparece para mim (a RLS só mostra os meus silenciados). */
const SEM_SILENCIADOS = sql`NOT EXISTS (SELECT 1 FROM conversa_silenciados s WHERE s.igreja_id = c.igreja_id AND s.usuario_id = mgb_usuario_atual() AND s.silenciado_id = c.autor_id)`;

/** Quem escreveu pode corrigir a mensagem por até 1 hora. */
export const PRAZO_EDICAO_MS = 60 * 60_000;

type Linha = { id: string; texto: string; apagada_em: unknown; editada_em?: Date | string | null; autor_id: string | null; nome: string | null; avatar: string | null; criado_em: Date | string;
  resposta_a_id?: string | null; r_texto?: string | null; r_autor?: string | null };

/** A conta pode abrir a conversa deste ministério? (é do ministério ou da liderança). */
export async function podeConversar(tx: Transacao, ministerioId: string): Promise<boolean> {
  const { rows } = await tx.execute<{ ok: boolean }>(sql`SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AND mgb_na_conversa(${ministerioId}) AS ok`);
  return rows[0]?.ok === true;
}

/** Até 140 letras numa linha, para o trecho da mensagem respondida. */
export function trechoDaResposta(t: string): string {
  const uma = t.replace(/\s+/g, ' ').trim();
  return uma.length > 140 ? `${uma.slice(0, 139)}…` : uma;
}

function montar(l: Linha, eu: { usuarioId: string; lideranca: boolean }): MensagemConversa {
  const apagada = l.apagada_em !== null;
  const minha = l.autor_id === eu.usuarioId;
  return {
    id: l.id, texto: apagada ? null : l.texto, apagada,
    autor: l.autor_id && l.nome !== null ? { id: l.autor_id, nome: l.nome, avatar: l.avatar } : null,
    minha, podeApagar: !apagada && (minha || eu.lideranca), criadoEm: new Date(l.criado_em).toISOString(),
    ...(!apagada && l.editada_em ? { editadaEm: new Date(l.editada_em).toISOString() } : {}),
    ...(!apagada && minha && Date.now() - new Date(l.criado_em).getTime() < PRAZO_EDICAO_MS ? { podeEditar: true } : {}),
    ...(l.resposta_a_id ? { respostaA: { id: l.resposta_a_id, autor: l.r_texto == null ? null : l.r_autor ?? null, texto: l.r_texto == null ? null : trechoDaResposta(l.r_texto) } } : {}),
  };
}

/**
 * Página da conversa, da mais velha para a mais nova. Os ids são UUID v7 (crescem com o tempo),
 * então servem de cursor: `antes` traz as anteriores, `depois` as que chegaram (para o app ir buscando).
 */
export async function lerConversa(tx: Transacao, ministerioId: string, eu: { usuarioId: string; lideranca: boolean }, o: { antes?: string; depois?: string } = {}) {
  const filtro = o.depois ? sql`AND c.id > ${o.depois}::uuid` : o.antes ? sql`AND c.id < ${o.antes}::uuid` : sql``;
  const ordem = o.depois ? sql`c.id ASC` : sql`c.id DESC`;
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor
    FROM conversa_mensagens c LEFT JOIN usuarios u ON u.id = c.autor_id LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true
    WHERE c.ministerio_id = ${ministerioId} AND ${SEM_SILENCIADOS} ${filtro} ORDER BY ${ordem} LIMIT ${POR_PAGINA + 1}`);
  const temMais = rows.length > POR_PAGINA;
  const pagina = rows.slice(0, POR_PAGINA);
  if (!o.depois) pagina.reverse();
  const { rows: silenciados } = await tx.execute<{ id: string; nome: string }>(sql`SELECT u.id, u.nome FROM conversa_silenciados s
    JOIN usuarios u ON u.id = s.silenciado_id WHERE s.igreja_id = mgb_igreja_atual() AND s.usuario_id = mgb_usuario_atual() ORDER BY u.nome`);
  const itens = pagina.map((l) => montar(l, eu));
  const reacoes = await reacoesDe(tx, itens.filter((m) => !m.apagada).map((m) => m.id), eu.usuarioId);
  for (const m of itens) if (!m.apagada) m.reacoes = reacoes.get(m.id) ?? [];
  await comEnquetes(tx, itens, eu.usuarioId);
  const salvas = await salvasDe(tx, itens.filter((m) => !m.apagada).map((m) => m.id));
  for (const m of itens) if (salvas.has(m.id)) m.salva = true;
  return { silenciados, itens, antes: !o.depois && temMais ? pagina[0]!.id : null, fixada: await mensagemFixada(tx, ministerioId, eu) };
}

/** Quais destas mensagens a pessoa guardou (a RLS só mostra as dela). */
export async function salvasDe(tx: Transacao, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { rows } = await tx.execute<{ mensagem_id: string }>(sql`SELECT s.mensagem_id FROM conversa_salvas s
    WHERE s.mensagem_id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})`);
  return new Set(rows.map((r) => r.mensagem_id));
}

/** As mensagens que a pessoa guardou, das guardadas mais novas para as mais velhas (até `limite`). Some se foi apagada ou se ela não abre mais a conversa. */
export async function minhasSalvas(tx: Transacao, eu: { usuarioId: string; lideranca: boolean }, limite = 100): Promise<MensagemSalva[]> {
  const { rows } = await tx.execute<Linha & { ministerio_id: string; ministerio: string; salva_em: Date | string }>(sql`
    SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor,
      c.ministerio_id, mi.nome AS ministerio, s.criado_em AS salva_em
    FROM conversa_salvas s JOIN conversa_mensagens c ON c.id = s.mensagem_id JOIN ministerios mi ON mi.id = c.ministerio_id LEFT JOIN usuarios u ON u.id = c.autor_id
    LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true
    WHERE c.igreja_id = mgb_igreja_atual() AND mgb_na_conversa(c.ministerio_id) AND c.apagada_em IS NULL AND ${SEM_SILENCIADOS}
    ORDER BY s.criado_em DESC LIMIT ${limite}`);
  const itens = rows.map((l) => ({ ministerioId: l.ministerio_id, ministerio: l.ministerio, salvaEm: new Date(l.salva_em).toISOString(), mensagem: { ...montar(l, eu), salva: true } }));
  await comEnquetes(tx, itens.map((i) => i.mensagem), eu.usuarioId);
  return itens;
}

/** Reações das mensagens (quem eu silenciei não entra), por mensagem. */
export async function reacoesDe(tx: Transacao, ids: string[], euId: string): Promise<Map<string, ReacaoMensagem[]>> {
  const mapa = new Map<string, ReacaoMensagem[]>();
  if (ids.length === 0) return mapa;
  const { rows } = await tx.execute<{ mensagem_id: string; emoji: string; usuario_id: string; nome: string }>(sql`
    SELECT r.mensagem_id, r.emoji, r.usuario_id, u.nome FROM conversa_reacoes r JOIN usuarios u ON u.id = r.usuario_id
    WHERE r.mensagem_id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
      AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s WHERE s.igreja_id = r.igreja_id AND s.usuario_id = mgb_usuario_atual() AND s.silenciado_id = r.usuario_id)
    ORDER BY r.criado_em`);
  for (const id of ids) {
    const dela = rows.filter((l) => l.mensagem_id === id).map((l) => ({ emoji: l.emoji, usuarioId: l.usuario_id, nome: l.nome }));
    if (dela.length) mapa.set(id, juntarReacoes(dela, euId));
  }
  return mapa;
}

/** Enquetes das mensagens, com os votos (sem os de quem a pessoa silenciou). */
export async function enquetesDe(tx: Transacao, ids: string[], euId: string): Promise<Map<string, EnqueteDaMensagem>> {
  const mapa = new Map<string, EnqueteDaMensagem>();
  if (ids.length === 0) return mapa;
  const lista = sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `);
  const { rows: enquetes } = await tx.execute<{ mensagem_id: string; opcoes: string[]; multipla: boolean; encerrada: boolean; encerra_em: Date | string | null; pode: boolean }>(sql`
    SELECT e.mensagem_id, e.opcoes, e.multipla, (e.encerrada_em IS NOT NULL OR coalesce(e.encerra_em <= now(), false)) AS encerrada, e.encerra_em,
      (c.autor_id = mgb_usuario_atual() OR mgb_na_lideranca()) AS pode
    FROM conversa_enquetes e JOIN conversa_mensagens c ON c.id = e.mensagem_id WHERE e.mensagem_id IN (${lista})`);
  if (enquetes.length === 0) return mapa;
  const { rows: votos } = await tx.execute<{ mensagem_id: string; opcao: number; usuario_id: string; nome: string }>(sql`
    SELECT v.mensagem_id, v.opcao, v.usuario_id, u.nome FROM conversa_votos v JOIN usuarios u ON u.id = v.usuario_id
    WHERE v.mensagem_id IN (${sql.join(enquetes.map((e) => sql`${e.mensagem_id}::uuid`), sql`, `)})
      AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s WHERE s.igreja_id = v.igreja_id AND s.usuario_id = mgb_usuario_atual() AND s.silenciado_id = v.usuario_id)
    ORDER BY v.criado_em`);
  for (const e of enquetes) {
    const dela = votos.filter((v) => v.mensagem_id === e.mensagem_id).map((v) => ({ opcao: Number(v.opcao), usuarioId: v.usuario_id, nome: v.nome }));
    mapa.set(e.mensagem_id, juntarVotos(e.opcoes, e.multipla, dela, euId, { encerrada: e.encerrada, podeEncerrar: e.pode, encerraEm: e.encerra_em ? new Date(e.encerra_em).toISOString() : null }));
  }
  return mapa;
}

async function comEnquetes(tx: Transacao, itens: MensagemConversa[], euId: string): Promise<MensagemConversa[]> {
  const enquetes = await enquetesDe(tx, itens.filter((m) => !m.apagada).map((m) => m.id), euId);
  for (const m of itens) { const e = enquetes.get(m.id); if (e && !m.apagada) m.enquete = e; }
  return itens;
}

/** A mensagem fixada no topo, se ainda existe e não foi apagada (e o autor não foi silenciado por quem lê). */
export async function mensagemFixada(tx: Transacao, ministerioId: string, eu: { usuarioId: string; lideranca: boolean }) {
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor
    FROM ministerios mi JOIN conversa_mensagens c ON c.id = mi.mensagem_fixada_id LEFT JOIN usuarios u ON u.id = c.autor_id LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true
    WHERE mi.id = ${ministerioId} AND c.apagada_em IS NULL AND ${SEM_SILENCIADOS}`);
  if (!rows[0]) return null;
  const [m] = await comEnquetes(tx, [montar(rows[0], eu)], eu.usuarioId);
  return m!;
}

const ACENTOS = 'áàâãäéèêëíìîïóòôõöúùûüç';
const SEM_ACENTOS = 'aaaaaeeeeiiiiooooouuuuc';

/** Busca o termo nas mensagens do ministério (sem diferenciar maiúscula nem acento), das mais novas para as mais velhas. */
export async function buscarNaConversa(tx: Transacao, ministerioId: string, eu: { usuarioId: string; lideranca: boolean }, termo: string, limite = 30) {
  const t = termo.trim().toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`);
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor
    FROM conversa_mensagens c LEFT JOIN usuarios u ON u.id = c.autor_id LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true
    WHERE c.ministerio_id = ${ministerioId} AND c.apagada_em IS NULL AND ${SEM_SILENCIADOS}
      AND translate(lower(c.texto), ${ACENTOS}, ${SEM_ACENTOS}) LIKE '%' || translate(${t}, ${ACENTOS}, ${SEM_ACENTOS}) || '%'
    ORDER BY c.id DESC LIMIT ${limite}`);
  return rows.map((l) => montar(l, eu));
}

/** As enquetes da conversa do ministério (até 30): as abertas primeiro, depois as encerradas, das mais novas para as mais velhas. */
export async function enquetesDaConversa(tx: Transacao, ministerioId: string, eu: { usuarioId: string; lideranca: boolean }, limite = 30) {
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, NULL AS r_texto, NULL AS r_autor
    FROM conversa_enquetes e JOIN conversa_mensagens c ON c.id = e.mensagem_id LEFT JOIN usuarios u ON u.id = c.autor_id
    WHERE c.ministerio_id = ${ministerioId} AND c.apagada_em IS NULL AND ${SEM_SILENCIADOS}
    ORDER BY (e.encerrada_em IS NOT NULL OR coalesce(e.encerra_em <= now(), false)), c.id DESC LIMIT ${limite}`);
  return comEnquetes(tx, rows.map((l) => montar(l, eu)), eu.usuarioId);
}

/** Quem é do ministério e ainda não votou na enquete (menos quem pergunta), por nome. */
export async function quemFaltaVotar(tx: Transacao, ministerioId: string, mensagemId: string, euId: string) {
  const { rows } = await tx.execute<{ id: string; nome: string; avatar: string | null }>(sql`
    SELECT DISTINCT u.id, u.nome, u.avatar FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id JOIN usuarios u ON u.id = m.usuario_id
    WHERE mm.ministerio_id = ${ministerioId} AND m.usuario_id <> ${euId}
      AND NOT EXISTS (SELECT 1 FROM conversa_votos v WHERE v.mensagem_id = ${mensagemId} AND v.usuario_id = m.usuario_id)
    ORDER BY u.nome`);
  return rows;
}

/** Quem pode ler a conversa (do ministério ou da liderança), para achar os "@nome" de uma mensagem. */
export async function quemLeAConversa(tx: Transacao, ministerioId: string) {
  const { rows } = await tx.execute<{ id: string; nome: string }>(sql`SELECT DISTINCT u.id, u.nome FROM membros m JOIN usuarios u ON u.id = m.usuario_id
    WHERE m.igreja_id = mgb_igreja_atual() AND (m.papel IN ('lider', 'admin')
      OR EXISTS (SELECT 1 FROM ministerio_membros mm WHERE mm.ministerio_id = ${ministerioId} AND mm.membro_id = m.id))`);
  return rows;
}

/** As mensagens dos últimos 30 dias que chamam a pessoa por "@nome" (ou "@todos" vindo da liderança) ou respondem a uma mensagem dela, as mais novas primeiro. */
export async function minhasMencoes(tx: Transacao, eu: { usuarioId: string; lideranca: boolean; nome: string }, limite = 30): Promise<MencaoConversa[]> {
  const { rows } = await tx.execute<Linha & { ministerio_id: string; ministerio: string; autor_lider: boolean; r_minha: boolean; na_escala: boolean }>(sql`
    SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor, c.ministerio_id, mi.nome AS ministerio,
      EXISTS (SELECT 1 FROM membros ma WHERE ma.igreja_id = c.igreja_id AND ma.usuario_id = c.autor_id AND ma.papel IN ('lider', 'admin')) AS autor_lider,
      EXISTS (SELECT 1 FROM conversa_mensagens om WHERE om.id = c.resposta_a_id AND om.autor_id = ${eu.usuarioId}) AS r_minha,
      EXISTS (SELECT 1 FROM escalas e JOIN membros me ON me.id = e.membro_id
        WHERE me.usuario_id = ${eu.usuarioId} AND NOT e.rascunho AND e.confirmacao <> 'recusado'
          AND e.culto_id = (SELECT cu.id FROM cultos cu WHERE cu.ministerio_id = c.ministerio_id AND cu.data >= c.criado_em - interval '3 hours'
            AND cu.data < c.criado_em + interval '14 days' ORDER BY cu.data LIMIT 1)) AS na_escala
    FROM conversa_mensagens c JOIN ministerios mi ON mi.id = c.ministerio_id LEFT JOIN usuarios u ON u.id = c.autor_id LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true
    WHERE c.igreja_id = mgb_igreja_atual() AND mgb_na_conversa(c.ministerio_id) AND c.apagada_em IS NULL
      AND (c.texto LIKE '%@%' OR EXISTS (SELECT 1 FROM conversa_mensagens om WHERE om.id = c.resposta_a_id AND om.autor_id = ${eu.usuarioId}))
      AND c.autor_id IS DISTINCT FROM ${eu.usuarioId} AND c.criado_em > now() - interval '30 days' AND ${SEM_SILENCIADOS}
    ORDER BY c.id DESC LIMIT 300`);
  const alvo = [{ id: eu.usuarioId, nome: eu.nome }];
  return rows.flatMap((l) => {
    const tipo = mencionados(l.texto, alvo, { podeTodos: l.autor_lider }).length > 0 || (l.autor_lider && l.na_escala && chamaAEscala(l.texto)) ? 'mencao' as const
      : l.resposta_a_id && l.r_minha ? 'resposta' as const : null;
    return tipo ? [{ ministerioId: l.ministerio_id, ministerio: l.ministerio, mensagem: montar(l, eu), tipo }] : [];
  }).slice(0, limite);
}

/** Enquetes abertas dos últimos 14 dias, nas conversas que a pessoa abre, em que ela ainda não votou (as mais novas primeiro, até 10). */
export async function enquetesSemMeuVoto(tx: Transacao, usuarioId: string): Promise<EnqueteSemMeuVoto[]> {
  const { rows } = await tx.execute<{ id: string; ministerio_id: string; ministerio: string; texto: string; autor: string | null; criado_em: Date | string; votantes: number; encerra_em: Date | string | null }>(sql`
    SELECT c.id, c.ministerio_id, mi.nome AS ministerio, c.texto, u.nome AS autor, c.criado_em, e.encerra_em,
      (SELECT count(DISTINCT v.usuario_id)::int FROM conversa_votos v WHERE v.mensagem_id = c.id) AS votantes
    FROM conversa_enquetes e JOIN conversa_mensagens c ON c.id = e.mensagem_id JOIN ministerios mi ON mi.id = c.ministerio_id
    LEFT JOIN usuarios u ON u.id = c.autor_id
    WHERE c.igreja_id = mgb_igreja_atual() AND mgb_na_conversa(c.ministerio_id) AND c.apagada_em IS NULL AND e.encerrada_em IS NULL
      AND (e.encerra_em IS NULL OR e.encerra_em > now()) AND c.autor_id IS DISTINCT FROM ${usuarioId} AND c.criado_em > now() - interval '14 days'
      AND NOT EXISTS (SELECT 1 FROM conversa_votos v WHERE v.mensagem_id = c.id AND v.usuario_id = ${usuarioId})
      AND ${SEM_SILENCIADOS}
    ORDER BY e.encerra_em ASC NULLS LAST, c.id DESC LIMIT 10`);
  return rows.map((l) => ({ mensagemId: l.id, ministerioId: l.ministerio_id, ministerio: l.ministerio, pergunta: l.texto, autor: l.autor,
    criadoEm: new Date(l.criado_em).toISOString(), votantes: Number(l.votantes), encerraEm: l.encerra_em ? new Date(l.encerra_em).toISOString() : null }));
}

/**
 * Na rodada de avisos: a enquete com prazo que fecha nas próximas 12 horas (aberta há pelo menos 6) lembra, uma vez,
 * quem é do ministério e ainda não votou (menos quem fez a enquete e quem silenciou quem fez). Devolve quantas enquetes.
 */
export async function rodarLembretesDeEnquete(banco: Banco, o: Pick<OpcoesAvisos, 'push' | 'limite' | 'log'>): Promise<number> {
  if (!o.push) return 0;
  const { rows } = await banco.execute<{ mensagem_id: string; igreja_id: string; ministerio_id: string; autor_id: string | null; texto: string | null }>(
    sql`select * from mgb_enquetes_a_lembrar(${o.limite ?? 20})`);
  for (const r of rows) {
    if (!r.autor_id) continue;
    try {
      const { ids, ministerio } = await comContexto(banco, { usuarioId: r.autor_id, igrejaId: r.igreja_id }, async (tx) => {
        const [m] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, r.ministerio_id));
        const { rows: faltam } = await tx.execute<{ id: string }>(sql`
          SELECT DISTINCT m.usuario_id AS id FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id
          WHERE mm.ministerio_id = ${r.ministerio_id} AND m.usuario_id <> ${r.autor_id}
            AND NOT EXISTS (SELECT 1 FROM conversa_votos v WHERE v.mensagem_id = ${r.mensagem_id} AND v.usuario_id = m.usuario_id)
            AND m.usuario_id NOT IN (SELECT q FROM mgb_quem_me_silenciou() AS q)`);
        return { ids: faltam.map((x) => x.id), ministerio: m?.nome ?? 'ministério' };
      });
      if (!ids.length) continue;
      const texto = (r.texto ?? '').replace(/\s+/g, ' ');
      await o.push.avisar(ids, {
        titulo: `⏳ A enquete do ${ministerio} fecha logo`, corpo: texto.length > 120 ? `${texto.slice(0, 117)}…` : texto, escrito: true,
        url: `/conversa/${r.ministerio_id}?igrejaId=${r.igreja_id}&enquetes=1`, etiqueta: `enquete-${r.mensagem_id}`,
      });
    } catch (e) { o.log?.(`lembrete automático da enquete ${r.mensagem_id} não saiu`, e); }
  }
  return rows.length;
}

/**
 * Para o resumo da semana da liderança: enquetes ainda abertas, de 2 a 14 dias, em que menos da metade do ministério votou
 * (só ministérios com 3 pessoas ou mais). Até 3, da menos votada para a mais votada: `"pergunta" no Louvor: 2 de 8 votaram.`
 */
export async function enquetesPoucoVotadas(tx: Transacao, agora: Date): Promise<string[]> {
  const { rows } = await tx.execute<{ texto: string; ministerio: string; votantes: number; pessoas: number }>(sql`
    SELECT c.texto, mi.nome AS ministerio,
      (SELECT count(DISTINCT v.usuario_id)::int FROM conversa_votos v WHERE v.mensagem_id = c.id) AS votantes,
      (SELECT count(DISTINCT m.usuario_id)::int FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id WHERE mm.ministerio_id = c.ministerio_id AND m.usuario_id IS NOT NULL) AS pessoas
    FROM conversa_enquetes e JOIN conversa_mensagens c ON c.id = e.mensagem_id JOIN ministerios mi ON mi.id = c.ministerio_id
    WHERE c.igreja_id = mgb_igreja_atual() AND c.apagada_em IS NULL AND e.encerrada_em IS NULL AND coalesce(e.encerra_em > ${agora}, true)
      AND c.criado_em BETWEEN ${new Date(agora.getTime() - 14 * 86_400_000)} AND ${new Date(agora.getTime() - 2 * 86_400_000)}`);
  return rows
    .map((r) => ({ ...r, votantes: Math.min(Number(r.votantes), Number(r.pessoas)), pessoas: Number(r.pessoas) }))
    .filter((r) => r.pessoas >= 3 && r.votantes * 2 < r.pessoas)
    .sort((a, b) => a.votantes / a.pessoas - b.votantes / b.pessoas)
    .slice(0, 3)
    .map((r) => {
      const texto = r.texto.replace(/\s+/g, ' ');
      const trecho = texto.length > 60 ? `${texto.slice(0, 59).trimEnd()}…` : texto;
      return `"${trecho}" no ${r.ministerio}: ${r.votantes} de ${r.pessoas} ${r.votantes === 1 ? 'votou' : 'votaram'}.`;
    });
}

/** Minhas enquetes que fecharam nos últimos 3 dias (à mão ou pelo prazo), as mais recentes primeiro, com o resultado. */
export async function minhasEnquetesFechadas(tx: Transacao, usuarioId: string): Promise<MinhaEnqueteFechada[]> {
  const { rows } = await tx.execute<{ id: string; ministerio_id: string; ministerio: string; texto: string; fechou_em: Date | string }>(sql`
    SELECT c.id, c.ministerio_id, mi.nome AS ministerio, c.texto, least(coalesce(e.encerrada_em, 'infinity'), coalesce(e.encerra_em, 'infinity')) AS fechou_em
    FROM conversa_enquetes e JOIN conversa_mensagens c ON c.id = e.mensagem_id JOIN ministerios mi ON mi.id = c.ministerio_id
    WHERE c.igreja_id = mgb_igreja_atual() AND c.autor_id = ${usuarioId} AND c.apagada_em IS NULL
      AND least(coalesce(e.encerrada_em, 'infinity'), coalesce(e.encerra_em, 'infinity')) BETWEEN now() - interval '3 days' AND now()
    ORDER BY fechou_em DESC LIMIT 5`);
  const enquetes = await enquetesDe(tx, rows.map((r) => r.id), usuarioId);
  return rows.flatMap((r) => {
    const e = enquetes.get(r.id);
    return e ? [{ mensagemId: r.id, ministerioId: r.ministerio_id, ministerio: r.ministerio, pergunta: r.texto,
      fechouEm: new Date(r.fechou_em).toISOString(), votantes: e.votantes, resultado: resultadoDaEnquete(e) }] : [];
  });
}

export async function umaMensagem(tx: Transacao, id: string, eu: { usuarioId: string; lideranca: boolean }) {
  const { rows } = await tx.execute<Linha>(sql`SELECT c.id, c.texto, c.apagada_em, c.editada_em, c.autor_id, u.nome, u.avatar, c.criado_em, c.resposta_a_id, rr.texto AS r_texto, rr.autor AS r_autor
    FROM conversa_mensagens c LEFT JOIN usuarios u ON u.id = c.autor_id LEFT JOIN LATERAL (SELECT o.texto, ou.nome AS autor FROM conversa_mensagens o LEFT JOIN usuarios ou ON ou.id = o.autor_id WHERE o.id = c.resposta_a_id AND o.apagada_em IS NULL AND NOT EXISTS (SELECT 1 FROM conversa_silenciados s2 WHERE s2.igreja_id = o.igreja_id AND s2.usuario_id = mgb_usuario_atual() AND s2.silenciado_id = o.autor_id)) rr ON true WHERE c.id = ${id}`);
  if (!rows[0]) return null;
  const [m] = await comEnquetes(tx, [montar(rows[0], eu)], eu.usuarioId);
  return m!;
}

/** As conversas que a conta pode abrir nesta igreja, com a última mensagem (as com conversa recente primeiro). */
export async function listarConversas(tx: Transacao): Promise<ResumoConversa[]> {
  const { rows } = await tx.execute<{ id: string; nome: string; texto: string | null; apagada_em: unknown; autor: string | null; criado_em: Date | string | null }>(sql`
    SELECT mi.id, mi.nome, u.texto, u.apagada_em, u.autor, u.criado_em
    FROM ministerios mi
    LEFT JOIN LATERAL (SELECT c.texto, c.apagada_em, us.nome AS autor, c.criado_em FROM conversa_mensagens c
      LEFT JOIN usuarios us ON us.id = c.autor_id WHERE c.ministerio_id = mi.id AND ${SEM_SILENCIADOS} ORDER BY c.id DESC LIMIT 1) u ON true
    WHERE mgb_na_conversa(mi.id)
    ORDER BY u.criado_em DESC NULLS LAST, mi.nome`);
  return rows.map((r) => ({
    ministerioId: r.id, ministerio: r.nome,
    ultima: r.criado_em ? { texto: r.apagada_em !== null ? null : r.texto, autor: r.autor, criadoEm: new Date(r.criado_em).toISOString() } : null,
  }));
}

/** O que a liderança tem para resolver, da denúncia mais velha para a mais nova. A RLS tira as mensagens de quem está vendo. */
export async function listarDenuncias(tx: Transacao): Promise<Denuncia[]> {
  const { rows } = await tx.execute<{ mensagem_id: string; ministerio: string; autor: string | null; texto: string; apagada: boolean; motivos: string[] | null; quantas: number; criado_em: Date | string }>(sql`
    SELECT d.mensagem_id, mi.nome AS ministerio, u.nome AS autor, (array_agg(d.texto ORDER BY d.criado_em))[1] AS texto, c.apagada_em IS NOT NULL AS apagada,
      array_agg(d.motivo ORDER BY d.criado_em) FILTER (WHERE d.motivo IS NOT NULL) AS motivos, count(*)::int AS quantas, min(d.criado_em) AS criado_em
    FROM conversa_denuncias d JOIN conversa_mensagens c ON c.id = d.mensagem_id JOIN ministerios mi ON mi.id = c.ministerio_id
      LEFT JOIN usuarios u ON u.id = c.autor_id
    WHERE d.igreja_id = mgb_igreja_atual() AND d.resolvida_em IS NULL AND c.autor_id IS DISTINCT FROM mgb_usuario_atual()
    GROUP BY d.mensagem_id, mi.nome, u.nome, c.apagada_em ORDER BY min(d.criado_em)`);
  return rows.map((r) => ({
    mensagemId: r.mensagem_id, ministerio: r.ministerio, autor: r.autor, texto: r.texto, apagada: r.apagada,
    motivos: r.motivos ?? [], quantas: r.quantas, criadoEm: new Date(r.criado_em).toISOString(),
  }));
}

/** Quem está escalado (escala publicada, sem recusa) no próximo encontro do ministério nos próximos 14 dias, para o "@escala". */
export async function escaladosDoProximo(tx: Transacao, ministerioId: string, agora = new Date()): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(sql`
    WITH proximo AS (SELECT id FROM cultos WHERE ministerio_id = ${ministerioId} AND data >= ${agora.toISOString()}::timestamptz - interval '3 hours'
      AND data < ${agora.toISOString()}::timestamptz + interval '14 days' ORDER BY data LIMIT 1)
    SELECT DISTINCT m.usuario_id AS id FROM escalas e JOIN proximo p ON p.id = e.culto_id JOIN membros m ON m.id = e.membro_id
    WHERE NOT e.rascunho AND e.confirmacao <> 'recusado'`);
  return rows.map((r) => r.id);
}

/** Quem falta votar, com a checagem de quem pode ver (quem fez a enquete ou a liderança). Usado pela rota e pelo MCP. */
export async function faltamVotar(banco: Banco, ctx: { usuarioId: string; igrejaId: string }, mensagemId: string) {
  return comContexto(banco, ctx, async (tx) => {
    const [msg] = await tx.select({ ministerioId: conversaMensagens.ministerioId, apagadaEm: conversaMensagens.apagadaEm })
      .from(conversaMensagens).where(eq(conversaMensagens.id, mensagemId));
    const e = (await enquetesDe(tx, [mensagemId], ctx.usuarioId)).get(mensagemId);
    if (!msg || msg.apagadaEm || !e) return 'nao_encontrada' as const;
    if (!e.podeEncerrar) return 'proibido' as const;
    const faltam = await quemFaltaVotar(tx, msg.ministerioId, mensagemId, ctx.usuarioId);
    const [ultimo] = await tx.select({ em: auditoria.criadoEm }).from(auditoria)
      .where(and(eq(auditoria.acao, 'lembrar'), eq(auditoria.entidade, 'conversa_enquetes'), eq(auditoria.entidadeId, mensagemId)))
      .orderBy(desc(auditoria.criadoEm)).limit(1);
    // O lembrete automático (perto do prazo) também conta como lembrete.
    const [auto] = await tx.select({ em: conversaEnquetes.lembreteAutoEm }).from(conversaEnquetes).where(eq(conversaEnquetes.mensagemId, mensagemId));
    const datas = [ultimo?.em, auto?.em].filter((d): d is Date => !!d);
    const lembradoEm = datas.length ? new Date(Math.max(...datas.map((d) => d.getTime()))).toISOString() : null;
    return { faltam: faltam.map((f) => ({ nome: f.nome, avatar: f.avatar })), lembradoEm };
  });
}
