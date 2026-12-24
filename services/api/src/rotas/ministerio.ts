import {
  MeuHistoricoEscala,
  AlterarCulto, ConfirmarEscala, CriarCulto, CriarIndisponibilidade, Culto, CultosGerados, Erro, GerarCultos,
  Escalar, IndisponiveisNoCulto, ListaCultos, ListaHistorico, type ItemHistorico, ListaIndisponibilidades, Substitutos, SugestaoEscala,
} from '@mgb/contratos';
import { encontroDaData, ListaLixeira, RelatorioEscala, Restaurado, RestauradoMinisterio } from '@mgb/contratos';
import { guardarNaLixeira, listarLixeira, restaurarDaLixeira, listarLixeiraMinisterios, restaurarMinisterioDaLixeira } from '../servicos/lixeira.js';
import { Indisponibilidade } from '@mgb/contratos';
import { CobrancaEscala } from '@mgb/contratos';
import { ListaDatasEspeciais, nomeDoEncontro, PlanoEnsaio, Retrospectiva } from '@mgb/contratos';
import { datasEspeciais } from '../servicos/datas-especiais.js';
import { retrospectivaDoAno } from '../servicos/retrospectiva.js';
import { planoDoEncontro } from '../servicos/plano-ensaio.js';
import { CuidadoEquipe, DIAS_NOVATO, DIAS_PARADO, DIAS_PAUSA, PausasMinisterio, RECUSAS_SEGUIDAS } from '@mgb/contratos';
import { cuidadoDoMinisterio, pausasDoMinisterio } from '../servicos/cuidado-equipe.js';
import { EscalaPublicada, FichaEncontro, PublicarEscala, soPublicado } from '@mgb/contratos';
import { fichaDoEncontro, folhaDoEncontro } from '../servicos/ficha-encontro.js';
import { Cheguei, DefinirPresenca, descreverIndisponibilidade, MarcarCheguei, podeMarcarCheguei } from '@mgb/contratos';
import { DefinirRoteiro, Roteiro } from '@mgb/contratos';
import { CoberturaMinisterio, IndicadoresMinisterio, MesPreenchido, PreencherMes } from '@mgb/contratos';
import { indicadoresDoMinisterioNoBanco } from '../servicos/indicadores.js';
import { coberturaDoMinisterioNoBanco } from '../servicos/cobertura.js';
import { escalarEmLote } from '../servicos/escalar-lote.js';
import { fixosForaDosEncontros, fixosQueAMarcacaoTira } from '../servicos/escala-fixa.js';
import { abaixoDoMinimo } from '../servicos/limite.js';

const FUNCAO_INSTRUMENTO = { teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro' } as const;
import { roteiroMomentos } from '../db/esquema/index.js';
import { momentosDoCulto } from '../servicos/roteiro.js';
import { aplicarTarefasPadrao } from '../servicos/tarefas.js';
import { relatorioEscala } from '../servicos/relatorio.js';
import { meuHistoricoEscala } from '../servicos/meu-historico.js';
import { and, asc, eq, gt, gte, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import {
  auditoria, cultos, escalas, igrejas, indisponibilidades, membros, ministerios, usuarios,
} from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { dataPorExtenso, mensagensDeCobranca, mensagensDeMudanca, type EscaladoAvisavel } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { avisarDaRede, cancelarDaRede, mudarNaRede } from '../servicos/rede-convites.js';
import type { EnviadorEmail, Mensagem } from '../auth/email.js';
import { listarHistorico } from '../servicos/historico.js';
import { idiomaDoNavegador } from '../servicos/pagina.js';
import { datasDosEncontros, deForaDoCulto, substitutosDoCulto, sugestaoDoCulto } from '../servicos/sugestao.js';
import { listarCultos } from '../servicos/ministerio.js';
import { entraEmRascunho, publicarEscala } from '../servicos/rascunho.js';
import { indisponiveisEm, minhasIndisponibilidades } from '../servicos/indisponivel.js';
import { csvDoHistorico, csvDoMes, csvDoRelatorio, folhaDoMes, limitesDoMes, linhasDoMes } from '../servicos/planilha.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const ParamEscala = ParamIgreja.extend({ escalaId: z.uuid() });
const ParamIndisp = ParamIgreja.extend({ indisponibilidadeId: z.uuid() });
const DIA = 86_400_000;

type Ctx = { igrejaId: string; usuarioId: string };

async function meuMembroId(tx: Transacao, ctx: Ctx): Promise<string> {
  const [m] = await tx.select({ id: membros.id }).from(membros)
    .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
  return m!.id;
}

/** Escalados (membros) do culto que querem e-mail, menos quem fez a mudança. */
async function escaladosAvisaveis(tx: Transacao, cultoId: string, exceto: string): Promise<EscaladoAvisavel[]> {
  return tx.select({
    escala_id: escalas.id, usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, funcao: escalas.funcao,
  }).from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(escalas.cultoId, cultoId), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'), eq(usuarios.avisosEmail, true), ne(usuarios.id, exceto)))
    .orderBy(asc(escalas.criadoEm));
}

export const rotasMinisterio: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string; push?: Push }> = async (app, opcoes) => {
  /** Manda sem segurar a resposta; falha de e-mail vai para o log. */
  const enviarTodas = (lista: Mensagem[]) => {
    for (const m of lista) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'aviso de mudança não saiu'));
  };
  app.addHook('onRequest', app.exigirLogin);

  // ---------- Cultos ----------

  app.get('/igrejas/:igrejaId/cultos', {
    schema: {
      summary: 'Cultos do período, com escala e repertório',
      description: 'Sem datas, mostra de ontem até daqui a 60 dias.',
      tags: ['ministério'], operationId: 'listarCultos', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({
        de: z.iso.datetime({ offset: true }).optional(),
        ate: z.iso.datetime({ offset: true }).optional(),
        ministerioId: z.uuid().optional(),
      }),
      response: { 200: ListaCultos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const de = req.query.de ? new Date(req.query.de) : new Date(Date.now() - DIA);
    const ate = req.query.ate ? new Date(req.query.ate) : new Date(Date.now() + 60 * DIA);
    const opcoes = { ministerioId: req.query.ministerioId, verContato: PAPEIS_GESTAO.includes(ctx.papel) };
    return { itens: await comContexto(app.banco, ctx, (tx) => listarCultos(tx, de, ate, opcoes)) };
  });

  app.post('/igrejas/:igrejaId/cultos', {
    schema: {
      summary: 'Cria um culto ou ensaio (liderança)',
      tags: ['ministério'], operationId: 'criarCulto', security: seguranca,
      params: ParamIgreja, body: CriarCulto,
      response: { 201: Culto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const culto = await comContexto(app.banco, ctx, async (tx) => {
      let padrao: string[] | null = null;
      if (req.body.ministerioId) {
        const [m] = await tx.select({ id: ministerios.id, tarefas: ministerios.tarefas }).from(ministerios).where(eq(ministerios.id, req.body.ministerioId));
        if (!m) return null;
        padrao = m.tarefas;
      }
      const [c] = await tx.insert(cultos).values({
        igrejaId: ctx.igrejaId, data: new Date(req.body.data), local: req.body.local ?? null,
        ministerioId: req.body.ministerioId ?? null, tipo: req.body.tipo ?? 'culto', titulo: req.body.titulo || null,
        chegadaMin: req.body.chegadaMin || null, observacao: req.body.observacao || null,
      }).returning();
      await auditar(tx, ctx, 'criar', 'cultos', c!.id, req.body);
      await aplicarTarefasPadrao(tx, ctx.igrejaId, c!.id, padrao);
      return c!;
    });
    if (!culto) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return res.code(201).send({
      id: culto.id, data: culto.data.toISOString(), local: culto.local, tipo: culto.tipo, titulo: culto.titulo,
      ministerioId: culto.ministerioId, chegadaMin: culto.chegadaMin, observacao: culto.observacao, escala: [], repertorio: [],
    });
  });

  app.patch('/igrejas/:igrejaId/cultos/:cultoId', {
    schema: {
      summary: 'Muda data, local, tipo, título, horário de chegada ou recado de um culto ou ensaio (liderança)',
      description: 'A escala e o repertório continuam. Se a data mudar, os lembretes passam a valer para a nova data.',
      tags: ['ministério'], operationId: 'alterarCulto', security: seguranca,
      params: ParamCulto, body: AlterarCulto,
      response: { 200: Culto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const b = req.body;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [antes] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId)).for('update');
      if (!antes) return null;
      const [c] = await tx.update(cultos).set({
        ...(b.data !== undefined && { data: new Date(b.data) }),
        ...(b.local !== undefined && { local: b.local || null }),
        ...(b.tipo !== undefined && { tipo: b.tipo }),
        ...(b.titulo !== undefined && { titulo: b.titulo || null }),
        ...(b.chegadaMin !== undefined && { chegadaMin: b.chegadaMin || null }),
        ...(b.observacao !== undefined && { observacao: b.observacao || null }),
      }).where(eq(cultos.id, req.params.cultoId)).returning();
      await auditar(tx, ctx, 'alterar', 'cultos', c!.id, { ...b, tipo: c!.tipo });
      const verContato = PAPEIS_GESTAO.includes(ctx.papel);
      const culto = (await listarCultos(tx, c!.data, c!.data, { verContato })).find((x) => x.id === c!.id)!;
      // Avisa a escala só quando muda quando ou onde, e o culto ainda vai acontecer.
      const mudou = antes.data.getTime() !== c!.data.getTime() || (antes.local ?? null) !== (c!.local ?? null);
      if (!mudou || c!.data <= new Date()) return { culto, mensagens: [], rede: [] };
      const rede = await mudarNaRede(tx, c!.id, c!.data, c!.local);
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const mensagens = mensagensDeMudanca({
        tipo: 'mudou', igreja: igreja?.nome ?? '', culto: { id: c!.id, tipo_evento: c!.tipo, titulo: c!.titulo },
        antes: { data: antes.data, local: antes.local }, depois: { data: c!.data, local: c!.local },
        pessoas: await escaladosAvisaveis(tx, c!.id, ctx.usuarioId), urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      return { culto, mensagens, rede };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    enviarTodas(r.mensagens);
    avisarDaRede(app, opcoes.push, r.rede, 'O encontro mudou de dia, hora ou lugar', 'Confira se ainda dá para você.');
    return r.culto;
  });

  app.delete('/igrejas/:igrejaId/cultos/:cultoId', {
    schema: {
      summary: 'Cancela (apaga) um culto ou ensaio, com a escala e o repertório dele (liderança)',
      description: 'Fica 30 dias na lixeira: dá para restaurar com POST /igrejas/:id/lixeira/:cultoId/restaurar.',
      tags: ['ministério'], operationId: 'cancelarCulto', security: seguranca,
      params: ParamCulto,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId)).for('update');
      if (!c) return null;
      // Antes de apagar: a escala sai junto com o culto.
      const pessoas = c.data > new Date() ? await escaladosAvisaveis(tx, c.id, ctx.usuarioId) : [];
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const rede = await cancelarDaRede(tx, { cultoId: c.id });
      await guardarNaLixeira(tx, ctx.igrejaId, ctx.usuarioId, c);
      await tx.delete(cultos).where(eq(cultos.id, c.id));
      await auditar(tx, ctx, 'apagar', 'cultos', c.id, { data: c.data.toISOString(), tipo: c.tipo, titulo: c.titulo });
      const mensagens = mensagensDeMudanca({
        tipo: 'cancelado', igreja: igreja?.nome ?? '', culto: { id: c.id, tipo_evento: c.tipo, titulo: c.titulo },
        antes: { data: c.data, local: c.local }, pessoas, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      return { mensagens, rede };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    enviarTodas(r.mensagens);
    avisarDaRede(app, opcoes.push, r.rede, 'Convite cancelado', 'A igreja cancelou o encontro. Você não precisa ir.');
    return res.code(204).send(null);
  });

  app.get('/igrejas/:igrejaId/lixeira', {
    schema: {
      summary: 'Encontros e ministérios apagados nos últimos 30 dias (liderança)',
      tags: ['ministério'], operationId: 'verLixeira', security: seguranca,
      params: ParamIgreja, response: { 200: ListaLixeira, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return comContexto(app.banco, ctx, async (tx) => ({ itens: await listarLixeira(tx), ministerios: await listarLixeiraMinisterios(tx) }));
  });

  app.post('/igrejas/:igrejaId/lixeira/:cultoId/restaurar', {
    schema: {
      summary: 'Devolve um encontro apagado, com a escala, as tarefas, o roteiro e o repertório (liderança)',
      description: 'Volta com os mesmos ids. Quem saiu da igreja não volta para a escala; o repertório volta se ainda existir sem encontro. '
        + 'Se o encontro ainda vai acontecer, quem está na escala recebe e-mail e notificação de que não foi cancelado (avisados).',
      tags: ['ministério'], operationId: 'restaurarDaLixeira', security: seguranca,
      params: ParamCulto, response: { 200: Restaurado, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const feito = await restaurarDaLixeira(tx, req.params.cultoId);
      if (!feito) return null;
      const { encontro, ...resto } = feito;
      await auditar(tx, ctx, 'restaurar', 'cultos', feito.cultoId, { ...encontro, escalas: feito.escalas, semVolta: feito.semVolta });
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, feito.cultoId));
      if (!c || c.data <= new Date()) return { resto: { ...resto, avisados: 0 }, mensagens: [], push: null };
      // Quem recebeu "cancelado" fica sabendo que voltou (e-mail para quem quer e push para todos da escala).
      const pessoas = await escaladosAvisaveis(tx, c.id, ctx.usuarioId);
      const daEscala = await tx.selectDistinct({ id: membros.usuarioId }).from(escalas)
        .innerJoin(membros, eq(membros.id, escalas.membroId))
        .where(and(eq(escalas.cultoId, c.id), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'), ne(membros.usuarioId, ctx.usuarioId)));
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const [mi] = c.ministerioId ? await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, c.ministerioId)) : [];
      const ids = daEscala.map((d) => d.id).filter((x): x is string => !!x);
      return {
        resto: { ...resto, avisados: ids.length },
        mensagens: mensagensDeMudanca({
          tipo: 'voltou', igreja: igreja?.nome ?? '', culto: { id: c.id, tipo_evento: c.tipo, titulo: c.titulo },
          antes: { data: c.data, local: c.local }, pessoas, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
        }),
        push: ids.length ? { ids, encontro: nomeDoEncontro({ tipo: c.tipo, titulo: c.titulo, ministerio: mi?.nome ?? null }), data: c.data, cultoId: c.id } : null,
      };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esse encontro não está mais na lixeira.' });
    enviarTodas(r.mensagens);
    if (r.push && opcoes.push) {
      const p = r.push;
      void opcoes.push.avisar(p.ids, {
        titulo: 'Não foi cancelado', corpo: `${p.encontro} · ${dataPorExtenso(p.data)} voltou. Você continua na escala.`,
        url: `/culto/${p.cultoId}?igrejaId=${req.params.igrejaId}`, etiqueta: `escala-${p.cultoId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de encontro restaurado não saiu'));
    }
    return r.resto;
  });

  app.post('/igrejas/:igrejaId/lixeira/ministerios/:ministerioId/restaurar', {
    schema: {
      summary: 'Devolve um ministério apagado, com quem participa, lugares fixos, conversa e pedidos (liderança)',
      description: 'Volta com os mesmos ids. Quem saiu da igreja não volta. Encontros e equipes que ficaram sem ministério voltam para ele.',
      tags: ['ministério'], operationId: 'restaurarMinisterioDaLixeira', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }), response: { 200: RestauradoMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const feito = await restaurarMinisterioDaLixeira(tx, req.params.ministerioId);
      if (!feito) return null;
      const { nome, ...resto } = feito;
      await auditar(tx, ctx, 'restaurar', 'ministerios', feito.ministerioId, { ministerio: nome, pessoas: feito.pessoas, semVolta: feito.semVolta });
      return resto;
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esse ministério não está mais na lixeira.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/cobrar', {
    schema: {
      summary: 'Cobra por e-mail e no celular quem ainda não respondeu a escala (liderança)',
      description: 'Manda um e-mail com o link de responder para cada escalado com resposta pendente. '
        + 'Devolve quantos foram avisados e o nome de quem não recebe e-mail (convidado ou avisos desligados). '
        + 'Quem tem conta e está pendente recebe também um aviso no celular (noCelular). Uma cobrança por culto a cada 6 horas.',
      tags: ['ministério'], operationId: 'cobrarEscala', security: seguranca,
      params: ParamCulto,
      response: { 200: CobrancaEscala, 401: Erro, 403: Erro, 404: Erro, 422: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId)).for('update');
      if (!c) return 'nao_encontrado' as const;
      if (c.data <= new Date()) return 'passou' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'cobrar'), eq(auditoria.entidadeId, c.id), gte(auditoria.criadoEm, new Date(Date.now() - 6 * 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const pendentes = await tx.select({
        escala_id: escalas.id, usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, funcao: escalas.funcao,
        avisos: usuarios.avisosEmail, convidado: escalas.convidadoNome,
      }).from(escalas)
        .leftJoin(membros, eq(membros.id, escalas.membroId))
        .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(escalas.cultoId, c.id), eq(escalas.rascunho, false), eq(escalas.confirmacao, 'pendente')))
        .orderBy(asc(escalas.criadoEm));
      const comEmail = pendentes.flatMap((p) => (p.usuario_id && p.email && p.nome && p.avisos && p.usuario_id !== ctx.usuarioId
        ? [{ escala_id: p.escala_id, usuario_id: p.usuario_id, email: p.email, nome: p.nome, funcao: p.funcao }] : []));
      const semEmail = [...new Set(pendentes.flatMap((p) => (p.usuario_id && p.avisos && p.email ? [] : [p.nome ?? p.convidado ?? 'Convidado'])))];
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const [eu] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      const mensagens = mensagensDeCobranca({
        igreja: igreja?.nome ?? '', quemCobra: eu?.nome ?? 'A liderança',
        culto: { id: c.id, data: c.data, local: c.local, tipo_evento: c.tipo, titulo: c.titulo },
        pessoas: comEmail, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      // No celular vai para todo pendente com conta (menos quem cobra), mesmo sem e-mail ou com os e-mails desligados.
      const celular = [...new Set(pendentes.flatMap((p) => (p.usuario_id && p.usuario_id !== ctx.usuarioId ? [p.usuario_id] : [])))];
      if (mensagens.length > 0 || celular.length > 0) {
        await auditar(tx, ctx, 'cobrar', 'cultos', c.id, { avisados: Math.max(mensagens.length, celular.length), data: c.data.toISOString() });
      }
      const titulo = nomeDoEncontro({ tipo: c.tipo, titulo: c.titulo, ministerio: null });
      return { mensagens, semEmail, celular, aviso: { titulo, quemCobra: eu?.nome ?? 'A liderança', data: c.data } };
    });
    if (r === 'nao_encontrado') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    if (r === 'passou') return res.code(422).send({ erro: 'ja_passou', mensagem: 'Esse encontro já passou.' });
    if (r === 'cedo') return res.code(429).send({ erro: 'cobrado_agora', mensagem: 'Você já cobrou esta escala há pouco. Dá para cobrar de novo daqui a 6 horas.' });
    enviarTodas(r.mensagens);
    if (opcoes.push && r.celular.length) {
      void opcoes.push.avisar(r.celular, {
        titulo: `Falta você responder: ${r.aviso.titulo}`,
        corpo: `${r.aviso.quemCobra.split(' ')[0]} está fechando a escala de ${dataPorExtenso(r.aviso.data)}. Toque para confirmar ou dizer que não pode.`,
        url: `/culto/${req.params.cultoId}?igrejaId=${ctx.igrejaId}`, etiqueta: `cobrar-${req.params.cultoId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da cobrança não saiu'));
    }
    return { avisados: r.mensagens.length, semEmail: r.semEmail, noCelular: opcoes.push ? r.celular.length : 0 };
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/cultos/gerar', {
    schema: {
      summary: 'Cria os cultos das próximas semanas pelos encontros do ministério (liderança)',
      description: 'Usa os encontros semanais do ministério (dia e hora de Brasília) e pula datas que já têm culto dele. '
        + 'Cada encontro novo sai com o tipo (culto ou ensaio) e a chegada do horário cadastrado. '
        + 'Com "escalar", preenche a escala de cada culto novo pelo rodízio, em ordem de data (quem toca num não é '
        + 'repetido logo no seguinte, se houver outra pessoa).',
      tags: ['ministério'], operationId: 'gerarCultos', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }), body: GerarCultos,
      response: { 201: CultosGerados, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select().from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!m) return 'nao_encontrado' as const;
      if (m.encontros.length === 0) return 'sem_encontros' as const;
      const agora = new Date();
      const datas = datasDosEncontros(m.encontros, agora, req.body.semanas);
      const existentes = await tx.select({ data: cultos.data }).from(cultos)
        .where(and(eq(cultos.ministerioId, m.id), gte(cultos.data, agora)));
      const ocupadas = new Set(existentes.map((c) => c.data.getTime()));
      const novas = datas.filter((d) => !ocupadas.has(d.getTime()));
      let vagasSemGente = 0;
      for (const data of novas) {
        const molde = encontroDaData(m.encontros, data);
        const [c] = await tx.insert(cultos).values({
          igrejaId: ctx.igrejaId, data, local: m.local, ministerioId: m.id,
          tipo: molde?.tipo ?? 'culto', chegadaMin: molde?.chegadaMin ?? null,
        }).returning();
        await auditar(tx, ctx, 'criar', 'cultos', c!.id, { data: data.toISOString(), ministerioId: m.id, gerado: true });
        await aplicarTarefasPadrao(tx, ctx.igrejaId, c!.id, m.tarefas);
        if (!req.body.escalar) continue;
        const s = (await sugestaoDoCulto(tx, c!.id))!;
        vagasSemGente += s.semGente.length;
        for (const e of s.sugestoes) {
          const [linha] = await tx.insert(escalas).values({
            igrejaId: ctx.igrejaId, cultoId: c!.id, membroId: e.membroId, funcao: e.funcao, rascunho: req.body.rascunho,
          }).returning({ id: escalas.id });
          await auditar(tx, ctx, 'escalar', 'escalas', linha!.id, { membroId: e.membroId, funcao: e.funcao, rodizio: true, ...(req.body.rascunho && { rascunho: true }) });
        }
      }
      const lista = novas.length === 0 ? [] : (await listarCultos(tx, novas[0]!, novas.at(-1)!, { ministerioId: m.id, verContato: true }))
        .filter((c) => novas.some((d) => d.toISOString() === c.data));
      return { cultos: lista, jaExistiam: datas.length - novas.length, vagasSemGente };
    });
    if (r === 'nao_encontrado') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    if (r === 'sem_encontros') {
      return res.code(422).send({ erro: 'sem_encontros', mensagem: 'Cadastre os dias e horários dos encontros do ministério primeiro.' });
    }
    return res.code(201).send(r);
  });

  // ---------- Escala ----------

  app.post('/igrejas/:igrejaId/cultos/:cultoId/escala', {
    schema: {
      summary: 'Escala um membro, ou alguém de fora, no culto (liderança)',
      description: 'Se o membro marcou indisponibilidade na data, escala mesmo assim e avisa em "indisponivel". '
        + 'Para quem não é da igreja, mande "convidado" (nome e contato) no lugar de "membroId". '
        + 'Com rascunho=true, só a liderança vê até publicar e ninguém é avisado. '
        + 'A mesma pessoa pode ser escalada em mais de uma função (uma chamada por função). '
        + 'Com aprendiz=true a pessoa entra em estágio: acompanha a função sem ocupar a vaga do ministério.',
      tags: ['ministério'], operationId: 'escalar', security: seguranca,
      params: ParamCulto, body: Escalar,
      response: { 201: Culto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const culto = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!c) return null;
      const { membroId, convidado } = req.body;
      if (membroId) {
        const [m] = await tx.select({ id: membros.id }).from(membros).where(eq(membros.id, membroId));
        if (!m) return null;
      }
      // Escalar de novo a mesma pessoa na mesma função não duplica (toque repetido no app).
      const rascunho = await entraEmRascunho(tx, c.id, req.body.rascunho);
      const [repetida] = await tx.select({ id: escalas.id, rascunho: escalas.rascunho }).from(escalas).where(and(
        eq(escalas.cultoId, c.id), eq(escalas.funcao, req.body.funcao),
        membroId ? eq(escalas.membroId, membroId) : eq(escalas.convidadoNome, convidado!.nome)));
      if (!repetida) {
        const [e] = await tx.insert(escalas).values({
          igrejaId: ctx.igrejaId, cultoId: c.id, membroId: membroId ?? null,
          convidadoNome: convidado?.nome ?? null, convidadoContato: convidado?.contato || null,
          funcao: req.body.funcao, tom: req.body.tom ?? null, rascunho, aprendiz: req.body.aprendiz ?? false,
        }).returning();
        await auditar(tx, ctx, 'escalar', 'escalas', e!.id, { ...req.body, rascunho });
      } else if (repetida.rascunho && !rascunho) {
        // Pediram para avisar já alguém que estava em rascunho: publica só essa pessoa.
        await tx.update(escalas).set({ rascunho: false, criadoEm: sql`now()` }).where(eq(escalas.id, repetida.id));
        await auditar(tx, ctx, 'escalar', 'escalas', repetida.id, { ...req.body, rascunho });
      }
      return (await listarCultos(tx, c.data, c.data, { verContato: true })).find((x) => x.id === c.id)!;
    });
    if (!culto) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto ou membro não encontrado.' });
    return res.code(201).send(culto);
  });

  app.post('/igrejas/:igrejaId/escala/publicar', {
    schema: {
      summary: 'Publica a escala em rascunho de um ou mais encontros (liderança)',
      description: 'A banda passa a ver, e quem entrou recebe o aviso para confirmar em poucos minutos. '
        + 'Encontro sem rascunho, ou que não é desta igreja, é ignorado. Quem já estava publicado não recebe nada de novo.',
      tags: ['ministério'], operationId: 'publicarEscala', security: seguranca,
      params: ParamIgreja, body: PublicarEscala,
      response: { 200: EscalaPublicada, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => publicarEscala(tx, ctx, req.body.cultoIds));
  });

  app.delete('/igrejas/:igrejaId/escalas/:escalaId', {
    schema: {
      summary: 'Tira um membro da escala (liderança)',
      tags: ['ministério'], operationId: 'desescalar', security: seguranca,
      params: ParamEscala,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const apagou = await comContexto(app.banco, ctx, async (tx) => {
      const rede = await cancelarDaRede(tx, { escalaId: req.params.escalaId });
      const r = await tx.delete(escalas).where(eq(escalas.id, req.params.escalaId))
        .returning({ id: escalas.id, cultoId: escalas.cultoId, membroId: escalas.membroId, funcao: escalas.funcao, rascunho: escalas.rascunho });
      const e = r[0];
      if (!e) return null;
      await auditar(tx, ctx, 'desescalar', 'escalas', req.params.escalaId);
      // Quem foi tirado de uma escala publicada e futura recebe um aviso, se não ficou em outra função no mesmo encontro.
      if (e.rascunho || !e.membroId) return { rede, aviso: null };
      const [c] = await tx.select({ data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, ministerioId: cultos.ministerioId }).from(cultos).where(eq(cultos.id, e.cultoId));
      if (!c || c.data <= new Date()) return { rede, aviso: null };
      const [ainda] = await tx.select({ id: escalas.id }).from(escalas).where(and(eq(escalas.cultoId, e.cultoId), eq(escalas.membroId, e.membroId)));
      if (ainda) return { rede, aviso: null };
      const [quem] = await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, e.membroId));
      const [mi] = c.ministerioId ? await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, c.ministerioId)) : [];
      if (!quem?.usuarioId || quem.usuarioId === ctx.usuarioId) return { rede, aviso: null };
      return { rede, aviso: { usuarioId: quem.usuarioId, encontro: nomeDoEncontro({ tipo: c.tipo, titulo: c.titulo, ministerio: mi?.nome ?? null }), data: c.data, funcao: e.funcao, cultoId: e.cultoId } };
    });
    if (!apagou) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Escala não encontrada.' });
    avisarDaRede(app, opcoes.push, apagou.rede, 'Convite cancelado', 'A igreja mudou a escala. Você não precisa ir.');
    if (apagou.aviso && opcoes.push) {
      const a = apagou.aviso;
      void opcoes.push.avisar([a.usuarioId], {
        titulo: 'Você saiu da escala', corpo: `${a.encontro} · ${dataPorExtenso(a.data)} (${a.funcao}). A liderança mudou a escala.`,
        url: `/culto/${a.cultoId}?igrejaId=${req.params.igrejaId}`, etiqueta: `escala-${a.cultoId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de saída da escala não saiu'));
    }
    return res.code(204).send(null);
  });

  app.put('/igrejas/:igrejaId/escalas/:escalaId/presenca', {
    schema: {
      summary: 'Chamada: marca se a pessoa veio ou faltou (liderança)',
      description: 'Vale a partir de 3 horas antes do encontro. presente nulo desmarca. Entra no relatório "quem tocou quanto".',
      tags: ['ministério'], operationId: 'definirPresenca', security: seguranca,
      params: ParamEscala, body: DefinirPresenca,
      response: { 200: DefinirPresenca, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [e] = await tx.select({ id: escalas.id, funcao: escalas.funcao, data: cultos.data, nome: usuarios.nome, convidado: escalas.convidadoNome })
        .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
        .leftJoin(membros, eq(membros.id, escalas.membroId)).leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(eq(escalas.id, req.params.escalaId));
      if (!e) return 'nao_encontrado' as const;
      if (e.data.getTime() - Date.now() > 3 * 3_600_000) return 'cedo' as const;
      await tx.update(escalas).set({ presente: req.body.presente }).where(eq(escalas.id, e.id));
      await auditar(tx, ctx, 'presenca', 'escalas', e.id, { presente: req.body.presente, funcao: e.funcao, quem: e.nome ?? e.convidado });
      return 'ok' as const;
    });
    if (r === 'nao_encontrado') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Escala não encontrada.' });
    if (r === 'cedo') return res.code(422).send({ erro: 'ainda_nao', mensagem: 'A chamada abre 3 horas antes do encontro.' });
    return { presente: req.body.presente };
  });

  app.put('/igrejas/:igrejaId/escalas/:escalaId/cheguei', {
    schema: {
      summary: 'A própria pessoa escalada marca que chegou ao encontro',
      description: 'De 2 horas antes até 2 horas depois do começo, só na própria escala (publicada, sem recusa). chegou=false desmarca. '
        + 'A liderança vê a hora na chamada; não muda a presença sozinho.',
      tags: ['ministério'], operationId: 'marcarCheguei', security: seguranca,
      params: ParamEscala, body: MarcarCheguei,
      response: { 200: Cheguei, 401: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const [e] = await tx.select({ id: escalas.id, data: cultos.data, confirmacao: escalas.confirmacao, rascunho: escalas.rascunho })
        .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
        .where(and(eq(escalas.id, req.params.escalaId), eq(escalas.membroId, membroId)));
      if (!e || e.rascunho || e.confirmacao === 'recusado') return 'nao' as const;
      if (!podeMarcarCheguei(e.data, new Date())) return 'fora' as const;
      const chegouEm = req.body.chegou ? new Date() : null;
      await tx.update(escalas).set({ chegouEm }).where(eq(escalas.id, e.id));
      return { chegouEm: chegouEm?.toISOString() ?? null };
    });
    if (r === 'nao') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa escala não é sua ou não existe.' });
    if (r === 'fora') return res.code(422).send({ erro: 'fora_da_hora', mensagem: 'Dá para marcar "Cheguei" de 2 horas antes até 2 horas depois do começo.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/escalas/:escalaId/confirmacao', {
    schema: {
      summary: 'O próprio músico confirma ou recusa a escala',
      tags: ['ministério'], operationId: 'confirmarEscala', security: seguranca,
      params: ParamEscala, body: ConfirmarEscala,
      response: { 200: z.object({ confirmacao: z.enum(['confirmado', 'recusado']) }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const r = await tx.update(escalas).set({ confirmacao: req.body.confirmacao })
        .where(and(eq(escalas.id, req.params.escalaId), eq(escalas.membroId, membroId), eq(escalas.rascunho, false)))
        .returning({ id: escalas.id });
      if (r.length) await auditar(tx, ctx, req.body.confirmacao, 'escalas', req.params.escalaId);
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa escala não é sua ou não existe.' });
    return { confirmacao: req.body.confirmacao };
  });

  app.post('/igrejas/:igrejaId/escalas/confirmar-todas', {
    schema: {
      summary: 'O próprio músico confirma de uma vez todas as escalas que esperam resposta',
      description: 'Só encontros que ainda vão acontecer, já publicados, sem pedido de troca aberto. Devolve quantas foram confirmadas.',
      tags: ['ministério'], operationId: 'confirmarTodasEscalas', security: seguranca,
      params: ParamIgreja,
      response: { 200: z.object({ confirmadas: z.number().int() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const confirmadas = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const futuras = tx.select({ id: cultos.id }).from(cultos).where(gt(cultos.data, new Date()));
      const r = await tx.update(escalas).set({ confirmacao: 'confirmado' })
        .where(and(eq(escalas.membroId, membroId), eq(escalas.confirmacao, 'pendente'), eq(escalas.rascunho, false),
          isNull(escalas.trocaPedidaEm), inArray(escalas.cultoId, futuras)))
        .returning({ id: escalas.id });
      for (const e of r) await auditar(tx, ctx, 'confirmado', 'escalas', e.id);
      return r.length;
    });
    return { confirmadas };
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/indisponiveis', {
    schema: {
      summary: 'Quem marcou que não pode tocar na data do culto (liderança)',
      description: 'Para o líder ver, antes de escalar, quem já avisou que não pode.',
      tags: ['ministério'], operationId: 'indisponiveisNoCulto', security: seguranca,
      params: ParamCulto,
      response: { 200: IndisponiveisNoCulto, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ids = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select({ data: cultos.data }).from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!c) return null;
      return [...await indisponiveisEm(tx, c.data)];
    });
    if (!ids) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return { membroIds: ids };
  });

  app.get('/igrejas/:igrejaId/escala-do-mes', {
    schema: {
      summary: 'Escala do mês em planilha (CSV) ou folha para imprimir (HTML)',
      description: 'Uma linha por pessoa e função, com a resposta de cada um. formato=html devolve uma página pronta para imprimir. Sem contatos.',
      tags: ['ministério'], operationId: 'escalaDoMes', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({
        mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM'),
        formato: z.enum(['csv', 'html']).default('csv'),
        ministerioId: z.uuid().optional(),
      }),
      response: { 200: z.string(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { de, ate } = limitesDoMes(req.query.mes);
    const { lista, igreja } = await comContexto(app.banco, ctx, async (tx) => ({
      // A planilha e a folha saem do app: só o que já foi publicado.
      lista: (await listarCultos(tx, de, ate, { ministerioId: req.query.ministerioId })).map(soPublicado),
      igreja: (await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId)))[0]?.nome ?? '',
    }));
    res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff');
    if (req.query.formato === 'html') return res.header('content-type', 'text/html; charset=utf-8').send(folhaDoMes(igreja, req.query.mes, lista));
    return res.header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="escala-${req.query.mes}.csv"`).send(csvDoMes(linhasDoMes(lista)));
  });

  app.post('/igrejas/:igrejaId/escala-do-mes/preencher', {
    schema: {
      summary: 'Preencher as vagas do mês pelo rodízio, em rascunho (liderança)',
      description: 'Para cada encontro futuro do mês (de um ministério, se informado), em ordem de data, escala pelo rodízio quem está livre '
        + 'nas vagas que faltam. Pula quem marcou que não pode, quem chegou no limite do mês e quem está em outro encontro perto. '
        + 'Tudo fica em rascunho: ninguém é avisado até a liderança publicar. Quem já está escalado continua.',
      tags: ['ministério'], operationId: 'preencherMes', security: seguranca,
      params: ParamIgreja, body: PreencherMes,
      response: { 200: MesPreenchido, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const { de, ate } = limitesDoMes(req.body.mes);
    return comContexto(app.banco, ctx, async (tx) => {
      const agora = new Date();
      const lista = await tx.select({ id: cultos.id, data: cultos.data, ministerioId: cultos.ministerioId }).from(cultos)
        .where(and(gte(cultos.data, de > agora ? de : agora), lte(cultos.data, ate),
          req.body.ministerioId ? eq(cultos.ministerioId, req.body.ministerioId) : undefined))
        .orderBy(asc(cultos.data));
      let escalados = 0; let vagasSemGente = 0;
      const cultoIds: string[] = [];
      const semGente: NonNullable<MesPreenchido['semGente']> = [];
      // Em ordem de data: o rodízio de cada encontro já enxerga quem entrou nos anteriores.
      for (const c of lista) {
        const s = await sugestaoDoCulto(tx, c.id);
        if (!s) continue;
        vagasSemGente += s.semGente.length;
        const faltou = [...s.semGente];
        if (s.sugestoes.length > 0) {
          const r = await escalarEmLote(tx, ctx, c, s.sugestoes.map((x) => ({ membroId: x.membroId, nome: x.nome, funcao: x.funcao })),
            { rodizio: true, mes: req.body.mes }, true);
          vagasSemGente += r.pulados.length;
          faltou.push(...r.pulados.map((p) => p.funcao));
          if (r.escalados) { escalados += r.escalados; cultoIds.push(c.id); }
        }
        if (faltou.length) semGente.push({ cultoId: c.id, data: c.data.toISOString(), funcoes: faltou, deFora: await deForaDoCulto(tx, c.id, faltou) });
      }
      // Quem tem lugar fixo e ficou de fora (não estava livre): a liderança fica sabendo por quê.
      const fixosFora = await fixosForaDosEncontros(tx, lista);
      // Quem pediu para tocar mais e, mesmo assim, ficou abaixo do mínimo no mês.
      const abaixo = await abaixoDoMinimo(tx, req.body.mes, req.body.ministerioId);
      return { encontros: cultoIds.length, escalados, vagasSemGente, cultoIds, semGente, fixosFora, abaixoDoMinimo: abaixo };
    });
  });

  app.get('/igrejas/:igrejaId/datas-especiais', {
    schema: {
      summary: 'Datas especiais que vêm aí (Páscoa, Dia das Mães, Natal…)',
      description: 'Calendário cristão e brasileiro dos próximos dias, com uma dica de repertório e os encontros já marcados em cada data. Para a liderança planejar com antecedência.',
      tags: ['ministério'], operationId: 'datasEspeciais', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(366).default(120) }),
      response: { 200: ListaDatasEspeciais, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => datasEspeciais(tx, req.query.dias)) };
  });

  app.get('/igrejas/:igrejaId/retrospectiva', {
    schema: {
      summary: 'Retrospectiva do ano: seus números e os da igreja',
      description: 'Encontros em que a pessoa serviu (sem recusa e sem falta marcada), funções, músicas mais tocadas, ministérios e mês mais corrido; e os números da igreja. "Quem mais serviu" só para a liderança. Só encontros que já aconteceram.',
      tags: ['ministério'], operationId: 'retrospectiva', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ ano: z.coerce.number().int().min(2020).max(2100).optional() }),
      response: { 200: Retrospectiva, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ano = req.query.ano ?? new Date(Date.now() - 3 * 3600_000).getUTCFullYear();
    return comContexto(app.banco, ctx, (tx) => retrospectivaDoAno(tx, ano, ctx.usuarioId, PAPEIS_GESTAO.includes(ctx.papel)));
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/plano-ensaio', {
    schema: {
      summary: 'Plano de ensaio: quanto tempo dar a cada música',
      description: 'Divide o tempo do ensaio pelas músicas conforme a equipe já conhece (nova, tocada poucas vezes, faz tempo, conhecida), contando os cultos do ministério no último ano. Ensaio sem repertório usa o do próximo culto do ministério (até 14 dias).',
      tags: ['ministério'], operationId: 'planoDeEnsaio', security: seguranca,
      params: ParamIgreja.extend({ cultoId: z.uuid() }),
      querystring: z.object({ minutos: z.coerce.number().int().min(20).max(300).default(90) }),
      response: { 200: PlanoEnsaio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => planoDoEncontro(tx, req.params.cultoId, req.query.minutos));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/ficha', {
    schema: {
      summary: 'Ficha do encontro: equipe, músicas, roteiro e tarefas numa folha',
      description: 'Para a mesa de som, o mural ou mandar no grupo. formato=html devolve uma página pronta para imprimir. Só o que já foi publicado na escala; sem contatos.',
      tags: ['ministério'], operationId: 'fichaDoEncontro', security: seguranca,
      params: ParamIgreja.extend({ cultoId: z.uuid() }),
      querystring: z.object({ formato: z.enum(['json', 'html']).default('json') }),
      response: { 200: z.union([FichaEncontro, z.string()]), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => fichaDoEncontro(tx, req.params.cultoId, ctx.usuarioId));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    res.header('cache-control', 'private, no-store');
    if (req.query.formato === 'html') return res.header('content-type', 'text/html; charset=utf-8').header('x-content-type-options', 'nosniff').send(folhaDoEncontro(r.igreja, r.ficha));
    return r.ficha;
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/roteiro', {
    schema: {
      summary: 'Roteiro do culto: os momentos que não são música',
      description: 'Abertura, oração, palavra, avisos… Cada momento diz quantas músicas do repertório vêm antes dele (posicao).',
      tags: ['ministério'], operationId: 'verRoteiro', security: seguranca,
      params: ParamCulto,
      response: { 200: Roteiro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, req.params.cultoId));
      return c ? momentosDoCulto(tx, c.id) : null;
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return { momentos: r };
  });

  app.put('/igrejas/:igrejaId/cultos/:cultoId/roteiro', {
    schema: {
      summary: 'Montar o roteiro do culto (liderança)',
      description: 'Troca todos os momentos pelos enviados, na ordem da lista. As músicas continuam no repertório.',
      tags: ['ministério'], operationId: 'definirRoteiro', security: seguranca,
      params: ParamCulto, body: DefinirRoteiro,
      response: { 200: Roteiro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo })
        .from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!c) return null;
      await tx.delete(roteiroMomentos).where(eq(roteiroMomentos.cultoId, c.id));
      if (req.body.momentos.length) {
        await tx.insert(roteiroMomentos).values(req.body.momentos.map((m, ordem) => ({
          igrejaId: ctx.igrejaId, cultoId: c.id, ordem, posicao: m.posicao, titulo: m.titulo,
          duracaoMin: m.duracaoMin ?? null, responsavel: m.responsavel || null, notas: m.notas || null, telao: m.telao || null,
        })));
      }
      await auditar(tx, ctx, 'definir_roteiro', 'cultos', c.id, {
        data: c.data.toISOString(), tipo: c.tipo, titulo: c.titulo, momentos: req.body.momentos.length,
      });
      return momentosDoCulto(tx, c.id);
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return { momentos: r };
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/cuidado', {
    schema: {
      summary: 'Cuidar da equipe: quem está parado, recusando, faltando ou puxado demais (liderança)',
      description: `Uma linha por pessoa do ministério que precisa de atenção, com uma frase pronta. Parado: sem tocar há ${DIAS_PARADO} dias e sem nada marcado (quem entrou há menos de ${DIAS_NOVATO} dias não conta). Recusando: as últimas ${RECUSAS_SEGUIDAS} respostas foram recusa. Puxado: 4 ou mais vezes em 30 dias e o dobro da média.`,
      tags: ['ministério'], operationId: 'cuidadoDaEquipe', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }),
      response: { 200: CuidadoEquipe, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => cuidadoDoMinisterio(tx, req.params.ministerioId));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/pausas', {
    schema: {
      summary: 'Quem do ministério está de pausa e quem entra em pausa nos próximos 30 dias (liderança)',
      description: `Pausa = marcou que não pode por ${DIAS_PAUSA} dias ou mais seguidos (dias fixos não contam). "agora": quem está de pausa, de quem volta primeiro para o último. "vem": quem começa uma pausa nos próximos 30 dias.`,
      tags: ['ministério'], operationId: 'pausasDoMinisterio', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }),
      response: { 200: PausasMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => pausasDoMinisterio(tx, req.params.ministerioId));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/indicadores', {
    schema: {
      summary: 'Como a escala do ministério anda mês a mês (liderança)',
      description: 'Para cada um dos últimos meses (o atual até hoje): encontros, pessoas diferentes, % confirmadas, recusas, % de presença na chamada, '
        + '% de encontros com todas as vagas e a nota média do "como foi". Convidado de fora e aprendiz não entram na confirmação. '
        + 'Destaques dizem o que mudou 15 pontos ou mais do penúltimo para o último mês com encontros.',
      tags: ['ministério'], operationId: 'indicadoresDoMinisterio', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }),
      querystring: z.object({ meses: z.coerce.number().int().min(2).max(12).default(6) }),
      response: { 200: IndicadoresMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => indicadoresDoMinisterioNoBanco(tx, req.params.ministerioId, req.query.meses));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/cobertura', {
    schema: {
      summary: 'Quem cobre cada função do ministério (liderança)',
      description: 'Para cada função (as vagas do ministério, ou os instrumentos que alguém toca): quem marcou o instrumento, quantas vezes tocou nela '
        + 'nos últimos dias, quem acompanhou como aprendiz e o risco: sem ninguém, curta (sem reserva: se alguém faltar, a vaga fica aberta) ou ok. '
        + 'Funções com risco vêm primeiro, com uma frase do que fazer.',
      tags: ['ministério'], operationId: 'coberturaDoMinisterio', security: seguranca,
      params: ParamIgreja.extend({ ministerioId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(30).max(365).default(90) }),
      response: { 200: CoberturaMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => coberturaDoMinisterioNoBanco(tx, req.params.ministerioId, req.query.dias));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/relatorio-escala', {
    schema: {
      summary: 'Quem tocou quanto nos últimos dias (liderança)',
      description: 'Para cada pessoa da igreja: quantas vezes foi escalada, quantas confirmou, recusou ou ficou sem resposta, '
        + 'em quais funções e quando tocou por último. Quem não tocou aparece com zero. Conta só cultos que já passaram.',
      tags: ['ministério'], operationId: 'relatorioEscala', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(365).default(90), ministerioId: z.uuid().optional() }),
      response: { 200: RelatorioEscala, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => relatorioEscala(tx, ctx.igrejaId, req.query.dias, new Date(), req.query.ministerioId));
  });

  app.get('/igrejas/:igrejaId/relatorio-escala/planilha', {
    schema: {
      summary: '"Quem tocou quanto" em planilha CSV (liderança)',
      description: 'O mesmo relatório, uma linha por pessoa, em CSV com ";" que o Excel em português abre com dois cliques.',
      tags: ['ministério'], operationId: 'relatorioEscalaPlanilha', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(365).default(90), ministerioId: z.uuid().optional() }),
      response: { 200: z.string(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => relatorioEscala(tx, ctx.igrejaId, req.query.dias, new Date(), req.query.ministerioId));
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="quem-tocou-${req.query.dias}-dias.csv"`).send(csvDoRelatorio(r));
  });

  app.get('/igrejas/:igrejaId/eu/historico-escala', {
    schema: {
      summary: 'Meu histórico de escalas na igreja',
      description: 'Quantas vezes toquei, em quais funções, por mês, as músicas que mais toquei e os encontros (até 50). '
        + 'Conta só encontros que já passaram; recusa conta à parte.',
      tags: ['ministério'], operationId: 'meuHistoricoEscala', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(730).default(365) }),
      response: { 200: MeuHistoricoEscala, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => meuHistoricoEscala(tx, ctx.igrejaId, ctx.usuarioId, req.query.dias));
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/sugestao', {
    schema: {
      summary: 'Sugere a escala do culto por rodízio (liderança)',
      description: 'Preenche as vagas da formação do ministério com quem toca o instrumento e tocou menos nos últimos 60 dias. '
        + 'Deixa de fora quem já está na escala, quem marcou que não pode e quem já toca em outro culto no mesmo dia. '
        + 'Para as funções sem ninguém no ministério, "deFora" traz até 3 pessoas livres da igreja que tocam o instrumento. Não grava nada.',
      tags: ['ministério'], operationId: 'sugerirEscala', security: seguranca,
      params: ParamCulto,
      response: { 200: SugestaoEscala, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const s = await comContexto(app.banco, ctx, (tx) => sugestaoDoCulto(tx, req.params.cultoId, true));
    if (!s) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return s;
  });

  app.get('/igrejas/:igrejaId/cultos/:cultoId/substitutos', {
    schema: {
      summary: 'Quem pode substituir numa função do culto (liderança)',
      description: 'Para quando alguém recusou: até 5 pessoas livres que tocam o instrumento da função, em ordem de rodízio. '
        + 'Se ninguém do ministério está livre, traz gente da igreja que marcou o instrumento no cadastro ("de outro ministério").',
      tags: ['ministério'], operationId: 'substitutosNoCulto', security: seguranca,
      params: ParamCulto, querystring: z.object({ funcao: z.string().trim().min(2).max(60) }),
      response: { 200: Substitutos, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => substitutosDoCulto(tx, req.params.cultoId, req.query.funcao));
    if (!itens) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    return { itens };
  });

  // ---------- Histórico (auditoria) ----------

  app.get('/igrejas/:igrejaId/historico', {
    schema: {
      summary: 'Histórico da igreja: quem fez o quê (liderança)',
      description: 'Do mais novo para o mais velho, em frases. Para a próxima página, mande em "antes" o "proximo" da resposta.',
      tags: ['ministério'], operationId: 'historicoIgreja', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({
        antes: z.string().max(80).optional(),
        limite: z.coerce.number().int().min(1).max(100).default(40),
      }),
      response: { 200: ListaHistorico, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const idioma = idiomaDoNavegador(req.headers['accept-language']);
    return comContexto(app.banco, ctx, (tx) => listarHistorico(tx, { ...req.query, idioma }));
  });

  app.get('/igrejas/:igrejaId/historico/planilha', {
    schema: {
      summary: 'Histórico da igreja em planilha CSV (liderança)',
      description: 'Uma linha por mudança dos últimos `dias` (padrão 90, até 730; no máximo 5.000 linhas), da mais nova para a mais velha, em CSV com ";" que o Excel em português abre com dois cliques.',
      tags: ['ministério'], operationId: 'historicoPlanilha', security: seguranca,
      params: ParamIgreja, querystring: z.object({ dias: z.coerce.number().int().min(1).max(730).default(90) }),
      response: { 200: z.string(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const desde = Date.now() - req.query.dias * 86_400_000;
    const itens = await comContexto(app.banco, ctx, async (tx) => {
      const todos: ItemHistorico[] = [];
      let antes: string | undefined;
      // Páginas de 100 até passar da data ou chegar no teto.
      for (;;) {
        const p = await listarHistorico(tx, { antes, limite: 100 });
        const dentro = p.itens.filter((i) => new Date(i.quando).getTime() >= desde);
        todos.push(...dentro);
        if (!p.proximo || dentro.length < p.itens.length || todos.length >= 5000) break;
        antes = p.proximo;
      }
      return todos.slice(0, 5000);
    });
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="historico-${req.query.dias}-dias.csv"`).send(csvDoHistorico(itens));
  });

  // ---------- Indisponibilidade (de cada um) ----------

  app.get('/igrejas/:igrejaId/indisponibilidades', {
    schema: {
      summary: 'Minhas indisponibilidades nesta igreja (ou, para a liderança, as de outra pessoa)',
      tags: ['ministério'], operationId: 'listarIndisponibilidades', security: seguranca,
      params: ParamIgreja, querystring: z.object({ membroId: z.uuid().optional() }),
      response: { 200: ListaIndisponibilidades, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    if (req.query.membroId && !PAPEIS_GESTAO.includes(ctx.papel)) return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só a liderança vê os dias de outra pessoa.' });
    const itens = await comContexto(app.banco, ctx, (tx) => minhasIndisponibilidades(tx, ctx.igrejaId, ctx.usuarioId, req.query.membroId));
    return { itens };
  });

  app.post('/igrejas/:igrejaId/indisponibilidades', {
    schema: {
      summary: 'Marca um período ou um dia fixo em que não posso tocar',
      description: 'Com recorrencia, vira dia fixo (toda semana, 1º a 4º ou último do mês): inicio é a partir de quando vale e, com fim, o horário do dia. '
        + 'A liderança pode mandar membroId para marcar por outra pessoa da igreja (quem avisou por fora do app).',
      tags: ['ministério'], operationId: 'criarIndisponibilidade', security: seguranca,
      params: ParamIgreja, body: CriarIndisponibilidade,
      response: { 201: Indisponibilidade, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    if (req.body.membroId && !PAPEIS_GESTAO.includes(ctx.papel)) return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só a liderança marca por outra pessoa.' });
    const i = await comContexto(app.banco, ctx, async (tx) => {
      const eu = await meuMembroId(tx, ctx);
      const outro = req.body.membroId && req.body.membroId !== eu
        ? (await tx.select({ id: membros.id, nome: usuarios.nome, usuarioId: membros.usuarioId }).from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
          .where(eq(membros.id, req.body.membroId)))[0] ?? null
        : undefined;
      if (outro === null) return null;
      const membroId = outro?.id ?? eu;
      const [linha] = await tx.insert(indisponibilidades).values({
        igrejaId: ctx.igrejaId, membroId, inicio: new Date(req.body.inicio), fim: new Date(req.body.fim),
        recorrencia: req.body.recorrencia ?? null,
      }).returning();
      await auditar(tx, ctx, 'criar', 'indisponibilidades', linha!.id, { ...req.body, ...(outro && { quem: outro.nome }) });
      // A própria pessoa tirou um dia em que tinha lugar fixo: a liderança precisa cobrir.
      const perdidos = outro ? [] : await fixosQueAMarcacaoTira(tx, membroId, linha!);
      const lideres = perdidos.length === 0 ? [] : (await tx.select({ usuarioId: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, [...PAPEIS_GESTAO]), ne(membros.usuarioId, ctx.usuarioId)))).map((m) => m.usuarioId);
      const [eu2] = perdidos.length === 0 ? [] : await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      return { ...linha!, avisar: outro?.usuarioId ?? null, perdidos, lideres, nome: eu2?.nome ?? 'Alguém' };
    });
    if (!i) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa pessoa não é desta igreja.' });
    // Marcado pela liderança: a pessoa fica sabendo (e apaga se não for isso).
    if (i.avisar && opcoes.push) {
      void opcoes.push.avisar([i.avisar], {
        titulo: 'A liderança marcou que você não pode',
        corpo: `${descreverIndisponibilidade(i)}. Se não for isso, é só apagar em "Dias em que não posso".`,
        url: `/indisponibilidade?igrejaId=${req.params.igrejaId}`, etiqueta: `indisp-${i.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da indisponibilidade não saiu'));
    }
    if (i.perdidos.length && i.lideres.length && opcoes.push) {
      const p = i.perdidos[0]!;
      const dia = p.data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
      const mais = i.perdidos.length > 1 ? ` e mais ${i.perdidos.length - 1} ${i.perdidos.length === 2 ? 'dia' : 'dias'}` : '';
      void opcoes.push.avisar(i.lideres, {
        titulo: `${i.nome.split(' ')[0]} não pode num dia de lugar fixo`,
        corpo: `${FUNCAO_INSTRUMENTO[p.instrumento]} · ${p.ministerio} em ${dia}${mais}. Vale ver quem cobre.`,
        url: `/ministerio/${p.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `fixa-fora-${i.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do lugar fixo perdido não saiu'));
    }
    return res.code(201).send({ id: i.id, inicio: i.inicio.toISOString(), fim: i.fim.toISOString(), recorrencia: i.recorrencia });
  });

  app.delete('/igrejas/:igrejaId/indisponibilidades/:indisponibilidadeId', {
    schema: {
      summary: 'Apaga uma indisponibilidade minha (a liderança apaga a de qualquer pessoa da igreja)',
      tags: ['ministério'], operationId: 'apagarIndisponibilidade', security: seguranca,
      params: ParamIndisp,
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const membroId = await meuMembroId(tx, ctx);
      const r = await tx.delete(indisponibilidades)
        .where(and(eq(indisponibilidades.id, req.params.indisponibilidadeId),
          PAPEIS_GESTAO.includes(ctx.papel) ? undefined : eq(indisponibilidades.membroId, membroId)))
        .returning({ id: indisponibilidades.id });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Indisponibilidade não encontrada.' });
    return res.code(204).send(null);
  });
};
