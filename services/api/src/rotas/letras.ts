import {
  chaveDaLetra, DecidirRetirada, Erro, Letra, ListaAchadasNaLetra, ListaLetras, ListaLetrasAnteriores, ListaLetrasEncontradas, ListaPedidosRetirada, MINIMO_TRECHO_LETRA, PaginaLetras, PedirRetirada, SalvarLetra, VersoesComLetra,
} from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { comContexto, type Transacao } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { souRevisor } from '../servicos/comunidade.js';
import {
  acharPelaLetra, apagarLetra, buscarLetra, decidirRetirada, letrasAnteriores, letrasDaIgreja, letrasDoCulto, listarPedidosRetirada, pedirRetirada, procurarLetras, salvarLetra, versoesComLetra,
} from '../servicos/letras.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamVersao = ParamIgreja.extend({ musicaId: z.uuid(), versaoId: z.uuid() });
const Feito = z.object({ feito: z.literal(true) });
const feito = { feito: true } as const;
const naoAchei = (mensagem: string) => ({ erro: 'nao_encontrado', mensagem });
const retirada = { erro: 'letra_retirada', mensagem: 'Esta letra saiu a pedido de quem tem o direito e não pode voltar.' };
const soRevisor = { erro: 'sem_permissao', mensagem: 'Só quem revisa os pedidos pode fazer isso.' };

export const rotasLetras: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string }> = async (app, opcoes) => {
  app.post('/direitos/pedidos', {
    config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    schema: {
      summary: 'Pede a retirada de uma letra (quem tem o direito; não precisa de conta)',
      tags: ['direitos'], operationId: 'pedirRetirada', body: PedirRetirada, response: { 201: Feito, 400: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const revisores = await comContexto(app.banco, {}, (tx) => pedirRetirada(tx, req.body));
    // O pedido já está guardado: se o e-mail falhar, ele continua na fila da revisão.
    const p = req.body;
    void Promise.allSettled(revisores.map((para) => opcoes.enviador.enviar({
      para, assunto: 'Pedido de retirada de letra no MyGospelBand',
      texto: `${p.nome} pediu a retirada de "${p.obra.replace(/\s+/g, ' ')}".\n\nVeja o pedido e decida em ${opcoes.urlPublica}/revisao`,
    }))).then((rs) => rs.forEach((r) => { if (r.status === 'rejected') app.log.warn({ err: r.reason }, 'e-mail do pedido de retirada falhou'); }));
    return res.code(201).send(feito);
  });

  await app.register(async (privado: typeof app) => {
    privado.addHook('onRequest', app.exigirLogin);

    privado.get('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/letra', {
      schema: {
        summary: 'Letra com cifra da versão (só a igreja vê)',
        tags: ['músicas'], operationId: 'verLetra', security: seguranca,
        params: ParamVersao, response: { 200: Letra, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const l = await comContexto(app.banco, ctx, (tx) => buscarLetra(tx, req.params.musicaId, req.params.versaoId));
      return l ?? res.code(404).send(naoAchei('Esta versão ainda não tem letra.'));
    });

    privado.put('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/letra', {
      schema: {
        summary: 'Salva a letra com cifra de uma versão da igreja (qualquer membro)',
        description: 'Precisa dizer de onde veio. Fica só no banco da igreja e não vai para a comunidade.',
        tags: ['músicas'], operationId: 'salvarLetra', security: seguranca,
        params: ParamVersao, body: SalvarLetra, response: { 200: Letra, 400: Erro, 401: Erro, 404: Erro, 409: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const { musicaId, versaoId } = req.params;
      const r = await comContexto(app.banco, ctx, async (tx) => {
        const l = await salvarLetra(tx, ctx, musicaId, versaoId, req.body);
        // Sem o texto na auditoria: uma retirada precisa apagar a letra de verdade.
        if (typeof l !== 'string') await auditar(tx, ctx, 'salvar_letra', 'versao_letras', versaoId, { origem: l.origem, detalheOrigem: l.detalheOrigem });
        return l;
      });
      if (r === 'versao') return res.code(404).send(naoAchei('Versão da igreja não encontrada.'));
      if (r === 'retirada') return res.code(409).send(retirada);
      return r;
    });

    privado.delete('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/letra', {
      schema: {
        summary: 'Apaga a letra da versão (liderança)',
        tags: ['músicas'], operationId: 'apagarLetra', security: seguranca,
        params: ParamVersao, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      const { musicaId, versaoId } = req.params;
      const ok = await comContexto(app.banco, ctx, async (tx) => {
        const r = await apagarLetra(tx, musicaId, versaoId);
        if (r) await auditar(tx, ctx, 'apagar', 'versao_letras', versaoId);
        return r;
      });
      return ok ? res.code(204).send(null) : res.code(404).send(naoAchei('Letra não encontrada.'));
    });

    privado.get('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId/letra/anteriores', {
      schema: {
        summary: 'Como a letra estava antes das últimas 10 mudanças (qualquer membro)',
        description: 'Para voltar atrás, salve o texto de novo pela rota da letra. Lista vazia se nunca mudou ou se a letra foi apagada ou retirada.',
        tags: ['músicas'], operationId: 'letrasAnteriores', security: seguranca,
        params: ParamVersao, response: { 200: ListaLetrasAnteriores, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return { itens: await comContexto(app.banco, ctx, (tx) => letrasAnteriores(tx, req.params.musicaId, req.params.versaoId)) };
    });

    privado.get('/igrejas/:igrejaId/cultos/:cultoId/letras', {
      schema: {
        summary: 'Letras das versões que estão no repertório do culto',
        description: 'Quando a música tem um arranjo só do encontro, a letra vem na ordem dele. A letra guardada na versão não muda.',
        tags: ['músicas'], operationId: 'letrasDoCulto', security: seguranca,
        params: ParamIgreja.extend({ cultoId: z.uuid() }), response: { 200: ListaLetras, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const itens = await comContexto(app.banco, ctx, (tx) => letrasDoCulto(tx, req.params.cultoId));
      return itens ? { itens } : res.code(404).send(naoAchei('Culto não encontrado.'));
    });

    privado.get('/igrejas/:igrejaId/letras', {
      schema: {
        summary: 'Todas as letras da igreja, em páginas, para guardar uma cópia (liderança)',
        description: 'As letras retiradas a pedido de quem tem o direito não vêm.',
        tags: ['músicas'], operationId: 'letrasDaIgreja', security: seguranca,
        params: ParamIgreja, querystring: z.object({ depois: z.uuid().optional(), limite: z.coerce.number().int().min(1).max(100).default(100) }),
        response: { 200: PaginaLetras, 400: Erro, 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      return comContexto(app.banco, ctx, (tx) => letrasDaIgreja(tx, ctx.igrejaId, req.query.depois, req.query.limite));
    });

    privado.get('/igrejas/:igrejaId/letras/versoes', {
      schema: {
        summary: 'Quais versões da igreja já têm letra, cifra ou partitura (qualquer membro)',
        description: 'Só os ids, sem o texto. Serve para saber o que falta escrever. `semAcordes` são as que têm a letra, mas não a cifra.',
        tags: ['músicas'], operationId: 'versoesComLetra', security: seguranca,
        params: ParamIgreja, response: { 200: VersoesComLetra, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return comContexto(app.banco, ctx, (tx) => versoesComLetra(tx, ctx.igrejaId));
    });

    privado.get('/igrejas/:igrejaId/letras/busca', {
      schema: {
        summary: 'Acha músicas por um trecho da letra que a igreja guardou (qualquer membro)',
        description: 'Ignora acento, maiúscula, pontuação e acordes. Devolve até 20 músicas, com a linha em que o trecho começa.',
        tags: ['músicas'], operationId: 'acharPelaLetra', security: seguranca,
        params: ParamIgreja,
        querystring: z.object({ trecho: z.string().max(200).refine((t) => chaveDaLetra(t).length >= MINIMO_TRECHO_LETRA, { message: 'Escreva um pedaço maior da letra.' }) }),
        response: { 200: ListaAchadasNaLetra, 400: Erro, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return { itens: await comContexto(app.banco, ctx, (tx) => acharPelaLetra(tx, ctx.igrejaId, req.query.trecho)) };
    });

    // ---------- Revisão dos pedidos ----------

    const comoRevisor = <T>(usuarioId: string, fn: (tx: Transacao) => Promise<T>) =>
      comContexto(app.banco, { usuarioId }, async (tx) => ((await souRevisor(tx)) ? { r: await fn(tx) } : null));

    privado.get('/revisao/pedidos', {
      schema: {
        summary: 'Pedidos de retirada que esperam decisão (revisores)',
        tags: ['direitos'], operationId: 'listarPedidosRetirada', security: seguranca,
        response: { 200: ListaPedidosRetirada, 401: Erro, 403: Erro },
      },
    }, async (req, res) => {
      const x = await comoRevisor(req.usuarioId!, listarPedidosRetirada);
      return x ? { itens: x.r } : res.code(403).send(soRevisor);
    });

    privado.get('/revisao/letras', {
      schema: {
        summary: 'Procura letras de todas as igrejas pelo título, sem mostrar o texto (revisores)',
        tags: ['direitos'], operationId: 'procurarLetras', security: seguranca,
        querystring: z.object({ titulo: z.string().trim().min(2).max(160) }),
        response: { 200: ListaLetrasEncontradas, 400: Erro, 401: Erro, 403: Erro },
      },
    }, async (req, res) => {
      const x = await comoRevisor(req.usuarioId!, (tx) => procurarLetras(tx, req.query.titulo));
      return x ? { itens: x.r } : res.code(403).send(soRevisor);
    });

    privado.post('/revisao/pedidos/:id', {
      schema: {
        summary: 'Decide um pedido: retira as letras escolhidas ou encerra sem retirar (revisores)',
        tags: ['direitos'], operationId: 'decidirRetirada', security: seguranca,
        params: z.object({ id: z.uuid() }), body: DecidirRetirada, response: { 200: Feito, 400: Erro, 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const x = await comoRevisor(req.usuarioId!, (tx) => decidirRetirada(tx, req.params.id, req.body));
      if (!x) return res.code(403).send(soRevisor);
      return x.r ? feito : res.code(404).send(naoAchei('Esse pedido já foi decidido.'));
    });
  });
};
