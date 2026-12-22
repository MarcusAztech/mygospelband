import { Erro, ListaTrocas, PedirTroca } from '@mgb/contratos';
import { and, eq, gt, isNotNull, ne } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail, Mensagem } from '../auth/email.js';
import { comContexto, type Transacao } from '../db/cliente.js';
import { cultos, escalas, igrejas, membros, usuarios } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { dataPorExtenso } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { substitutosDoCulto } from '../servicos/sugestao.js';
import { listarTrocas, mensagemDeTrocaAssumida, mensagensDePedidoDeTroca } from '../servicos/trocas.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamEscala = ParamIgreja.extend({ escalaId: z.uuid() });
type Ctx = { igrejaId: string; usuarioId: string };

async function meuMembro(tx: Transacao, ctx: Ctx) {
  const [m] = await tx.select({ id: membros.id, nome: usuarios.nome }).from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
  return m!;
}

/**
 * Troca de escala: quem não pode oferece a vaga (avisa por e-mail quem toca a função e está livre)
 * e outro membro assume. Quem assumir primeiro fica com a vaga; a liderança vê tudo no histórico.
 */
export const rotasTrocas: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string; push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);
  const enviarTodas = (lista: Mensagem[]) => {
    for (const m of lista) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'aviso de troca não saiu'));
  };
  const celular = (ids: string[], carga: Parameters<Push['avisar']>[1]) => {
    if (opcoes.push && ids.length) void opcoes.push.avisar(ids, carga).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de troca não saiu'));
  };

  app.get('/igrejas/:igrejaId/trocas', {
    schema: {
      summary: 'Vagas oferecidas para troca',
      description: 'Escalas de cultos futuros em que a pessoa não pode ir e ofereceu a vaga. possoAssumir diz se quem pergunta toca a função.',
      tags: ['ministério'], operationId: 'listarTrocas', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaTrocas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarTrocas(tx, ctx.usuarioId)) };
  });

  app.post('/igrejas/:igrejaId/escalas/:escalaId/troca', {
    schema: {
      summary: 'Pedir troca: não posso ir, alguém assume?',
      description: 'Só na própria escala e em culto que ainda vai acontecer. Manda e-mail (e notificação no celular) para até 5 pessoas livres que tocam a função; `avisados` conta os e-mails.',
      tags: ['ministério'], operationId: 'pedirTroca', security: seguranca,
      params: ParamEscala, body: PedirTroca,
      response: { 200: z.object({ avisados: z.number().int() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const eu = await meuMembro(tx, ctx);
      const recado = req.body.recado?.trim() || null;
      const [e] = await tx.select({ cultoId: escalas.cultoId, funcao: escalas.funcao }).from(escalas)
        .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
        .where(and(eq(escalas.id, req.params.escalaId), eq(escalas.membroId, eu.id), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'), gt(cultos.data, new Date())));
      if (!e) return null;
      await tx.update(escalas).set({ trocaPedidaEm: new Date(), trocaRecado: recado, confirmacao: 'pendente' }).where(eq(escalas.id, req.params.escalaId));
      const [c] = await tx.select({ id: cultos.id, data: cultos.data, local: cultos.local, tipo_evento: cultos.tipo, titulo: cultos.titulo })
        .from(cultos).where(eq(cultos.id, e.cultoId));
      await auditar(tx, ctx, 'pedir_troca', 'escalas', req.params.escalaId, { funcao: e.funcao, data: c!.data.toISOString() });
      const subs = (await substitutosDoCulto(tx, c!.id, e.funcao)) ?? [];
      const ids = subs.map((s) => s.membroId);
      const candidatos = ids.length === 0 ? [] : (await tx.select({ usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, membroId: membros.id, avisos: usuarios.avisosEmail })
        .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(eq(membros.igrejaId, ctx.igrejaId))).filter((p) => ids.includes(p.membroId) && p.usuario_id !== ctx.usuarioId);
      const pessoas = candidatos.filter((p) => p.avisos);
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const emails = mensagensDePedidoDeTroca({
        igreja: igreja!.nome, culto: c!, funcao: e.funcao, quem: eu.nome, recado, pessoas,
        urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      return { emails, celular: candidatos.map((p) => p.usuario_id), quem: eu.nome, funcao: e.funcao, culto: c! };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa escala não é sua, já passou ou não existe.' });
    enviarTodas(r.emails);
    celular(r.celular, {
      titulo: `Alguém assume ${r.funcao}?`,
      corpo: `${r.quem.split(' ')[0]} não pode ir em ${dataPorExtenso(r.culto.data)}. Quem tocar primeiro fica com a vaga.`,
      url: `/trocas?igrejaId=${req.params.igrejaId}`, etiqueta: `troca-${req.params.escalaId}`,
    });
    return { avisados: r.emails.length };
  });

  app.delete('/igrejas/:igrejaId/escalas/:escalaId/troca', {
    schema: {
      summary: 'Desistir da troca (vou poder ir)',
      tags: ['ministério'], operationId: 'cancelarTroca', security: seguranca,
      params: ParamEscala,
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const eu = await meuMembro(tx, ctx);
      const r = await tx.update(escalas).set({ trocaPedidaEm: null, trocaRecado: null })
        .where(and(eq(escalas.id, req.params.escalaId), eq(escalas.membroId, eu.id), isNotNull(escalas.trocaPedidaEm)))
        .returning({ id: escalas.id });
      if (r.length) await auditar(tx, ctx, 'cancelar_troca', 'escalas', req.params.escalaId);
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Não há troca pedida nessa escala.' });
    return res.code(204).send(null);
  });

  app.post('/igrejas/:igrejaId/escalas/:escalaId/assumir', {
    schema: {
      summary: 'Assumir a vaga oferecida',
      description: 'Qualquer membro da igreja, menos quem pediu. Quem assumir primeiro fica com a vaga, já confirmado. '
        + 'Recusado com 409 se já estou nesse culto na mesma função.',
      tags: ['ministério'], operationId: 'assumirTroca', security: seguranca,
      params: ParamEscala,
      response: { 200: z.object({ funcao: z.string(), cultoId: z.uuid() }), 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const eu = await meuMembro(tx, ctx);
      const [antes] = await tx.select({
        cultoId: escalas.cultoId, funcao: escalas.funcao, membroId: escalas.membroId,
        usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, avisos: usuarios.avisosEmail,
      }).from(escalas)
        .innerJoin(membros, eq(membros.id, escalas.membroId)).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(escalas.id, req.params.escalaId), isNotNull(escalas.trocaPedidaEm)));
      if (!antes || antes.membroId === eu.id) return { erro: 404 as const };
      const [c] = await tx.select({ id: cultos.id, data: cultos.data, local: cultos.local, tipo_evento: cultos.tipo, titulo: cultos.titulo })
        .from(cultos).where(and(eq(cultos.id, antes.cultoId), gt(cultos.data, new Date())));
      if (!c) return { erro: 404 as const };
      const [repetida] = await tx.select({ id: escalas.id }).from(escalas)
        .where(and(eq(escalas.cultoId, c.id), eq(escalas.membroId, eu.id), eq(escalas.funcao, antes.funcao)));
      if (repetida) return { erro: 409 as const };
      // Só uma pessoa leva: a condição da troca aberta vai no próprio UPDATE.
      const feito = await tx.update(escalas).set({ membroId: eu.id, confirmacao: 'confirmado', trocaPedidaEm: null, trocaRecado: null })
        .where(and(eq(escalas.id, req.params.escalaId), isNotNull(escalas.trocaPedidaEm), eq(escalas.membroId, antes.membroId!)))
        .returning({ id: escalas.id });
      if (!feito.length) return { erro: 404 as const };
      await auditar(tx, ctx, 'assumir_troca', 'escalas', req.params.escalaId, { funcao: antes.funcao, de: antes.nome });
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const avisar = antes.avisos ? [mensagemDeTrocaAssumida({
        igreja: igreja!.nome, culto: c, funcao: antes.funcao, quemAssumiu: eu.nome, para: antes,
        urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      })] : [];
      return { ok: { funcao: antes.funcao, cultoId: c.id }, avisar, celular: { usuarioId: antes.usuario_id, quem: eu.nome, data: c.data } };
    });
    if ('erro' in r) {
      return r.erro === 409
        ? res.code(409).send({ erro: 'ja_escalado', mensagem: 'Você já está nesse culto nessa função.' })
        : res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa vaga não está mais aberta.' });
    }
    enviarTodas(r.avisar);
    celular([r.celular.usuarioId], {
      titulo: 'Sua vaga foi assumida',
      corpo: `${r.celular.quem.split(' ')[0]} vai tocar ${r.ok.funcao} no seu lugar em ${dataPorExtenso(r.celular.data)}.`,
      url: `/culto/${r.ok.cultoId}?igrejaId=${req.params.igrejaId}`, etiqueta: `troca-${req.params.escalaId}`,
    });
    return r.ok;
  });
};
