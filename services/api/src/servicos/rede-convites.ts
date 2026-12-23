import { type ConviteRede, type CriarConviteRede, fraseDoValor, MAX_CONVITES_ABERTOS, MAX_MENSAGENS_SEM_RESPOSTA, type ResponderConviteRede } from '@mgb/contratos';
import { and, eq, gt, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, igrejas, redeBloqueios, redeConvites, redeMensagens } from '../db/esquema/index.js';
import { dataPorExtenso } from './avisos.js';
import type { Push } from './push.js';
import { acessoARede } from './rede.js';

const FUNCAO = { teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro' } as const;

export type RecusaDaRede = 'sem_acesso' | 'indisponivel' | 'nao_encontrado' | 'passou' | 'ja_convidou' | 'muitos' | 'nao_e_sua_vez' | 'mudou' | 'fechado' | 'espere' | 'cedo' | 'prazo' | 'ja_avaliou';
type Feito = { id: string; avisar: string };

/** O contexto de RLS da igreja vale só daqui até o fim da transação; nulo volta para "sem igreja". */
const entrarNaIgreja = (tx: Transacao, igrejaId: string | null) => tx.execute(sql`select set_config('app.igreja_id', ${igrejaId ?? ''}, true)`);

/** Com `culto`, a transação já está no contexto da igreja e a rota conferiu a liderança. */
export async function convidar(tx: Transacao, usuarioId: string, b: CriarConviteRede): Promise<Feito | RecusaDaRede> {
  if (await acessoARede(tx) !== 'liberado') return 'sem_acesso';
  let quando = new Date(b.quando ?? 0);
  let local = b.local ?? '';
  let igrejaNome: string | null = null;
  if (b.culto) {
    const [c] = await tx.select({ data: cultos.data, local: cultos.local, igreja: igrejas.nome }).from(cultos)
      .innerJoin(igrejas, eq(igrejas.id, cultos.igrejaId)).where(eq(cultos.id, b.culto.cultoId));
    if (!c) return 'nao_encontrado';
    quando = c.data;
    local = local || c.local || c.igreja;
    igrejaNome = c.igreja;
  }
  if (quando <= new Date()) return 'passou';
  // Um por vez, para dois toques não virarem dois convites nem passarem do limite.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`rede:${usuarioId}`}))`);
  const { rows: [ok] } = await tx.execute<{ ok: boolean }>(sql`select mgb_rede_convidavel(${b.paraId}) as ok`);
  if (!ok?.ok) return 'indisponivel';
  const meus = await tx.select({ paraId: redeConvites.paraId, quando: redeConvites.quando, situacao: redeConvites.situacao }).from(redeConvites)
    .where(and(eq(redeConvites.deId, usuarioId), or(eq(redeConvites.situacao, 'aberto'), eq(redeConvites.situacao, 'aceito')), gt(redeConvites.quando, new Date())));
  if (meus.some((c) => c.paraId === b.paraId && c.quando.getTime() === quando.getTime())) return 'ja_convidou';
  if (meus.filter((c) => c.situacao === 'aberto').length >= MAX_CONVITES_ABERTOS) return 'muitos';
  const [novo] = await tx.insert(redeConvites).values({
    deId: usuarioId, paraId: b.paraId, vezDe: b.paraId, igrejaId: b.culto?.igrejaId ?? null, igrejaNome, cultoId: b.culto?.cultoId ?? null,
    instrumento: b.instrumento, quando, local, detalhes: b.detalhes ?? '', valorCentavos: b.valorCentavos,
    pedeVeiculo: b.pedeVeiculo ?? false, pedeInstrumento: b.pedeInstrumento ?? false,
  }).returning({ id: redeConvites.id });
  return { id: novo!.id, avisar: b.paraId };
}

const travar = async (tx: Transacao, id: string) => (await tx.select().from(redeConvites).where(eq(redeConvites.id, id)).for('update'))[0];

async function sairDaEscala(tx: Transacao, c: typeof redeConvites.$inferSelect) {
  if (!c.escalaId || !c.igrejaId) return;
  await entrarNaIgreja(tx, c.igrejaId);
  await tx.delete(escalas).where(eq(escalas.id, c.escalaId));
  await entrarNaIgreja(tx, null);
}

export async function responder(tx: Transacao, usuarioId: string, id: string, b: ResponderConviteRede): Promise<Feito | RecusaDaRede> {
  const c = await travar(tx, id);
  if (!c) return 'nao_encontrado';
  if (c.quando <= new Date()) return 'passou';
  const feito = { id, avisar: c.deId === usuarioId ? c.paraId : c.deId };
  const fechar = (situacao: string, motivo?: string) => tx.update(redeConvites)
    .set({ situacao, vezDe: null, respondidoEm: new Date(), motivo: motivo || null }).where(eq(redeConvites.id, id));

  if (b.acao === 'cancelar') {
    // Aceito, qualquer um dos dois desiste; em aberto, só quem convidou (quem recebeu recusa).
    if (c.situacao !== 'aceito' && !(c.situacao === 'aberto' && c.deId === usuarioId)) return 'fechado';
    await sairDaEscala(tx, c);
    await fechar('cancelado', b.motivo);
    return feito;
  }
  if (c.situacao !== 'aberto') return 'fechado';
  if (b.acao === 'recusar' && (c.vezDe === usuarioId || c.paraId === usuarioId)) {
    await fechar('recusado', b.motivo);
    return feito;
  }
  if (c.vezDe !== usuarioId) return 'nao_e_sua_vez';
  if (await acessoARede(tx) !== 'liberado') return 'sem_acesso';
  if (b.acao === 'propor') {
    await tx.update(redeConvites).set({ valorCentavos: b.valorCentavos, vezDe: feito.avisar }).where(eq(redeConvites.id, id));
    return feito;
  }
  if (b.acao !== 'aceitar') return 'nao_e_sua_vez';
  if (b.valorCentavos !== c.valorCentavos) return 'mudou';
  // Antes de tudo: o WhatsApp e o nome inteiro do músico só saem com o convite aceito.
  await fechar('aceito');
  if (c.igrejaId && c.cultoId) {
    const { rows: [m] } = await tx.execute<{ nome: string; whatsapp: string | null }>(sql`select * from mgb_rede_convidado(${id})`);
    await entrarNaIgreja(tx, c.igrejaId);
    const [e] = await tx.insert(escalas).values({
      igrejaId: c.igrejaId, cultoId: c.cultoId, convidadoNome: m!.nome, convidadoContato: m!.whatsapp, funcao: FUNCAO[c.instrumento], confirmacao: 'confirmado',
    }).returning({ id: escalas.id });
    await entrarNaIgreja(tx, null);
    await tx.update(redeConvites).set({ escalaId: e!.id }).where(eq(redeConvites.id, id));
  }
  return feito;
}

/** Devolve se vale avisar no celular: uma vez a cada 2 minutos de conversa. */
export async function mandarMensagem(tx: Transacao, usuarioId: string, convite: ConviteRede, texto: string): Promise<{ avisar: boolean } | RecusaDaRede> {
  if (!convite.podeConversar) return 'fechado';
  if (await acessoARede(tx) !== 'liberado') return 'sem_acesso';
  await travar(tx, convite.id);
  const { rows: [antes] } = await tx.execute<{ minhas: number; dela: boolean; recente: boolean }>(sql`select
    count(*) filter (where autor_id = ${usuarioId})::int as minhas, coalesce(bool_or(autor_id <> ${usuarioId}), false) as dela,
    coalesce(bool_or(autor_id = ${usuarioId} and criado_em > now() - interval '2 minutes'), false) as recente
    from rede_mensagens where convite_id = ${convite.id}`);
  // Quem recebeu e ainda não respondeu não pode ser bombardeado.
  if (convite.situacao === 'aberto' && convite.sentido === 'enviado' && !antes!.dela && antes!.minhas >= MAX_MENSAGENS_SEM_RESPOSTA) return 'espere';
  await tx.insert(redeMensagens).values({ conviteId: convite.id, autorId: usuarioId, texto });
  return { avisar: !antes!.recente };
}

type Resultado = RecusaDaRede | 'ok';
export async function avaliar(tx: Transacao, conviteId: string, nota: number, texto: string): Promise<Resultado> {
  const { rows: [r] } = await tx.execute<{ r: Resultado }>(sql`select mgb_rede_avaliar(${conviteId}, ${nota}::int, ${texto}) as r`);
  return r!.r;
}
export async function responderAvaliacao(tx: Transacao, conviteId: string, texto: string): Promise<Resultado> {
  const { rows: [r] } = await tx.execute<{ r: Resultado }>(sql`select mgb_rede_responder_avaliacao(${conviteId}, ${texto}) as r`);
  return r!.r;
}

/** Bloquear também encerra os convites que ainda iam acontecer entre os dois. */
export async function mudarBloqueio(tx: Transacao, usuarioId: string, outroId: string, bloqueado: boolean): Promise<string[]> {
  if (!bloqueado) {
    await tx.delete(redeBloqueios).where(and(eq(redeBloqueios.usuarioId, usuarioId), eq(redeBloqueios.bloqueadoId, outroId)));
    return [];
  }
  const abertos = await tx.select().from(redeConvites).where(and(
    or(eq(redeConvites.deId, outroId), eq(redeConvites.paraId, outroId)), or(eq(redeConvites.situacao, 'aberto'), eq(redeConvites.situacao, 'aceito')),
    gt(redeConvites.quando, new Date()))).for('update');
  for (const c of abertos) {
    await sairDaEscala(tx, c);
    await tx.update(redeConvites).set({ situacao: 'cancelado', vezDe: null, respondidoEm: new Date() }).where(eq(redeConvites.id, c.id));
  }
  await tx.insert(redeBloqueios).values({ usuarioId, bloqueadoId: outroId }).onConflictDoNothing();
  return abertos.map((c) => c.id);
}

export interface AvisoDaRede { conviteId: string; usuarioId: string }
const paraAvisos = (rows: { convite_id: string; para_id: string }[]): AvisoDaRede[] => rows.map((r) => ({ conviteId: r.convite_id, usuarioId: r.para_id }));

/** A liderança cancelou o encontro ou tirou o convidado da escala: o convite cai junto. Chame antes de apagar. */
export const cancelarDaRede = async (tx: Transacao, o: { cultoId?: string; escalaId?: string }) => paraAvisos(
  (await tx.execute<{ convite_id: string; para_id: string }>(sql`select * from mgb_rede_cancelar(${o.cultoId ?? null}::uuid, ${o.escalaId ?? null}::uuid)`)).rows);

export const mudarNaRede = async (tx: Transacao, cultoId: string, quando: Date, local: string | null) => paraAvisos(
  (await tx.execute<{ convite_id: string; para_id: string }>(sql`select * from mgb_rede_mudar(${cultoId}::uuid, ${quando.toISOString()}::timestamptz, ${local})`)).rows);

/** Notificação que abre o convite. Falha no envio só vai para o log. */
export function avisarDaRede(app: Pick<FastifyInstance, 'log'>, push: Push | undefined, avisos: AvisoDaRede[], titulo: string, corpo: string) {
  for (const a of avisos) {
    void push?.avisar([a.usuarioId], { titulo, corpo, url: `/rede/convite/${a.conviteId}`, etiqueta: `rede-${a.conviteId}` })
      .catch((erro: unknown) => app.log.warn({ err: erro }, 'push da rede não saiu'));
  }
}

export const resumoDoConvite = (c: ConviteRede) => `${FUNCAO[c.instrumento]} · ${dataPorExtenso(c.quando)} · ${fraseDoValor(c.valorCentavos)}`;
