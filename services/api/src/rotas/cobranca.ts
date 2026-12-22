import { AbrirPortal, AssinarPlano, buscarPlano, Erro, PaginaDePagamento, PlanoDaIgreja } from '@mgb/contratos';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { atualizarAssinatura, conferirAssinatura, garantirCliente, planoDaIgreja } from '../servicos/cobranca.js';
import { AvisoInvalido } from '../servicos/cobranca-stripe.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const config = {
  rateLimit: {
    max: 10, timeWindow: '1 minute',
    keyGenerator: (req: FastifyRequest) => `${req.usuarioId ?? req.ip}:${(req.params as { igrejaId?: string }).igrejaId}`,
  },
};
const desligada = { erro: 'cobranca_desligada', mensagem: 'A cobrança não está ligada neste servidor.' };
const semAssinatura = { erro: 'sem_assinatura', mensagem: 'A igreja não tem assinatura.' };

/** Plano e assinatura da igreja: só a liderança vê e contrata. O pagamento acontece na página do Stripe. */
export const rotasCobranca: FastifyPluginAsyncZod<{ urlPublica: string }> = async (app, { urlPublica }) => {
  app.addHook('onRequest', app.exigirLogin);
  const volta = (igrejaId: string) => `${urlPublica.replace(/\/$/, '')}/plano?igrejaId=${igrejaId}`;

  app.get('/igrejas/:igrejaId/assinatura', {
    schema: {
      summary: 'Plano, uso e assinatura da igreja (liderança)',
      description: 'Traz os planos com preço e limites, quantas pessoas e ministérios a igreja tem e a assinatura atual.',
      tags: ['cobrança'], operationId: 'verAssinatura', security: seguranca,
      params: ParamIgreja, response: { 200: PlanoDaIgreja, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => planoDaIgreja(tx, ctx.igrejaId, app.cobranca));
  });

  app.post('/igrejas/:igrejaId/assinatura', {
    config,
    schema: {
      summary: 'Abrir a página de pagamento de um plano (liderança)',
      description: 'Devolve o endereço da página do Stripe. A assinatura só começa depois do pagamento. O nome da igreja e o e-mail de quem contrata vão para o Stripe.',
      tags: ['cobrança'], operationId: 'assinarPlano', security: seguranca,
      params: ParamIgreja, body: AssinarPlano, response: { 200: PaginaDePagamento, 401: Erro, 403: Erro, 404: Erro, 409: Erro, 503: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (!app.cobranca) return res.code(404).send(desligada);
    const plano = buscarPlano(req.body.plano)!;
    if (!plano.aberto) return res.code(409).send({ erro: 'plano_fechado', mensagem: `O plano ${plano.nome} ainda não abriu.` });
    const atual = await conferirAssinatura(app.banco, app.cobranca, ctx);
    if (atual?.situacao === 'processando') return res.code(409).send({ erro: 'pagamento_em_andamento', mensagem: 'O pagamento anterior ainda está sendo confirmado.' });
    if (atual?.situacao && atual.situacao !== 'encerrada') return res.code(409).send({ erro: 'ja_assina', mensagem: 'A igreja já tem assinatura. Para trocar de plano, use "Trocar plano ou pagamento".' });
    const clienteId = await garantirCliente(app.banco, app.cobranca, ctx, atual?.cliente);
    return { url: await app.cobranca.abrirPagamento({ clienteId, plano, volta: volta(ctx.igrejaId) }) };
  });

  app.post('/igrejas/:igrejaId/assinatura/portal', {
    config,
    schema: {
      summary: 'Abrir a página do Stripe para trocar de plano, pagar, ver faturas ou cancelar (liderança)',
      tags: ['cobrança'], operationId: 'abrirPortalDaAssinatura', security: seguranca,
      params: ParamIgreja, body: AbrirPortal, response: { 200: PaginaDePagamento, 401: Erro, 403: Erro, 404: Erro, 503: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (!app.cobranca) return res.code(404).send(desligada);
    const atual = await conferirAssinatura(app.banco, app.cobranca, ctx);
    const cancelar = req.body.acao === 'cancelar';
    if (!atual?.assinatura || (cancelar && atual.situacao === 'encerrada')) return res.code(404).send(semAssinatura);
    return { url: await app.cobranca.abrirPortal({ clienteId: atual.cliente, cancelar: cancelar ? atual.assinatura : undefined, volta: volta(ctx.igrejaId) }) };
  });

  app.post('/igrejas/:igrejaId/assinatura/conferir', {
    config,
    schema: {
      summary: 'Conferir a assinatura no Stripe agora (liderança)',
      description: 'Para a volta do pagamento, sem esperar o aviso do Stripe.',
      tags: ['cobrança'], operationId: 'conferirAssinatura', security: seguranca,
      params: ParamIgreja, response: { 200: PlanoDaIgreja, 401: Erro, 403: Erro, 404: Erro, 503: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (!app.cobranca) return res.code(404).send(desligada);
    await conferirAssinatura(app.banco, app.cobranca, ctx);
    return comContexto(app.banco, ctx, (tx) => planoDaIgreja(tx, ctx.igrejaId, app.cobranca));
  });
};

/** Avisos do Stripe. Sem login: quem prova a origem é a assinatura do corpo, por isso ele chega sem ser lido como JSON. */
export const rotaAvisoStripe: FastifyPluginAsyncZod = async (app) => {
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, corpo, pronto) => pronto(null, corpo));
  app.post('/cobranca/aviso', { schema: { hide: true } }, async (req, res) => {
    if (!app.cobranca) return res.code(404).send(desligada);
    let cliente: string | null;
    try {
      const assinatura = req.headers['stripe-signature'];
      cliente = app.cobranca.clienteDoAviso(req.body as Buffer, typeof assinatura === 'string' ? assinatura : '');
    } catch (erro) {
      if (!(erro instanceof AvisoInvalido)) throw erro;
      return res.code(400).send({ erro: 'aviso_invalido', mensagem: 'Assinatura inválida.' });
    }
    // Se falhar, responde erro e o Stripe manda de novo.
    if (cliente) await atualizarAssinatura(app.banco, app.cobranca, cliente);
    return { recebido: true };
  });
};
