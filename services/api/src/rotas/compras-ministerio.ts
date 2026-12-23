import { CompraMinisterio, ComprasEsperando, Erro, ListaComprasMinisterio, MAX_COMPRAS_ABERTAS, MudarCompra, PedirCompra, reais } from '@mgb/contratos';
import { and, count, eq, inArray } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto } from '../db/cliente.js';
import { ministerioCompras } from '../db/esquema/index.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { comprasEsperandoPorMinisterio, liderancaDoMinisterio, lerCompra, listarCompras } from '../servicos/compras-ministerio.js';
import { csvDasCompras } from '../servicos/planilha.js';
import { acessoAoMinisterio } from '../servicos/metas-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamCompra = ParamMinisterio.extend({ compraId: z.uuid() });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const semCompra = { erro: 'nao_encontrado', mensagem: 'Pedido de compra não encontrado.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança aprova, recusa e marca como comprado.' };
const FRASE: Record<string, string> = { aprovado: 'foi aprovado', comprado: 'foi comprado', recusado: 'não foi aprovado agora', pedido: 'voltou para a lista' };

/** Lista de compras do ministério: quem é do ministério pede; a liderança aprova, recusa e marca como comprado. */
export const rotasComprasMinisterio: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);
  const avisar = (quem: string[], carga: Parameters<Push['avisar']>[1]) => {
    if (!opcoes.push || !quem.length) return;
    void opcoes.push.avisar(quem, carga).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da compra não saiu'));
  };
  const pagina = (p: { igrejaId: string; ministerioId: string }) => `/ministerio/${p.ministerioId}?igrejaId=${p.igrejaId}&aba=recursos`;

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/compras', {
    schema: {
      summary: 'Lista de compras do ministério',
      description: 'Pedidos esperando e aprovados primeiro, depois comprados e recusados dos últimos 90 dias, com a soma aprovada e a comprada no mês. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'listarComprasMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaComprasMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarCompras(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.get('/igrejas/:igrejaId/compras-esperando', {
    schema: {
      summary: 'Pedidos de compra esperando nos ministérios que eu lidero',
      description: 'Para o Hoje: cada ministério (de que a pessoa é liderança, da igreja ou do ministério) com pedidos de compra esperando decisão, e os primeiros itens. Para as outras pessoas, vem vazio.',
      tags: ['ministério'], operationId: 'comprasEsperando', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: ComprasEsperando, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => comprasEsperandoPorMinisterio(tx));
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/compras/planilha', {
    schema: {
      summary: 'Lista de compras do ministério em planilha (CSV)',
      description: 'Para abrir no Excel ou mandar à tesouraria: item, quantidade, valor estimado, estado, para quê, quem pediu, quem decidiu e o dia da compra. Os mesmos itens da lista. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'planilhaCompras', security: seguranca,
      params: ParamMinisterio, response: { 200: z.string().describe('CSV separado por ponto e vírgula'), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const l = await listarCompras(tx, req.params.ministerioId);
      return l ? { csv: csvDasCompras(l.itens), nome: (await acessoAoMinisterio(tx, req.params.ministerioId)).nome ?? 'ministerio' } : null;
    });
    if (!r) return res.code(404).send(semMinisterio);
    const arquivo = `compras-${r.nome.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ministerio'}.csv`;
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${arquivo}"`).send(r.csv);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/compras', {
    schema: {
      summary: 'Pedir uma compra para o ministério',
      description: `Quem é do ministério pede (item, quantidade, valor estimado e para quê); a liderança recebe aviso no celular. Pedido da liderança já entra aprovado. Até ${MAX_COMPRAS_ABERTAS} pedidos em aberto por ministério.`,
      tags: ['ministério'], operationId: 'pedirCompra', security: seguranca,
      params: ParamMinisterio, body: PedirCompra, response: { 201: CompraMinisterio, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
      const [n] = await tx.select({ n: count() }).from(ministerioCompras)
        .where(and(eq(ministerioCompras.ministerioId, req.params.ministerioId), inArray(ministerioCompras.estado, ['pedido', 'aprovado'])));
      if ((n?.n ?? 0) >= MAX_COMPRAS_ABERTAS) return 'cheio' as const;
      const [c] = await tx.insert(ministerioCompras).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, item: req.body.item, quantidade: req.body.quantidade,
        valorCentavos: req.body.valorCentavos ?? null, motivo: req.body.motivo || null, pedidoPor: ctx.usuarioId,
        ...(a.lideranca ? { estado: 'aprovado', decididoPor: ctx.usuarioId } : {}),
      }).returning({ id: ministerioCompras.id });
      return { compra: (await lerCompra(tx, c!.id))!, ministerio: a.nome ?? 'ministério', avisar: a.lideranca ? [] : await liderancaDoMinisterio(tx, req.params.ministerioId) };
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'cheio') return res.code(409).send({ erro: 'muitas_compras', mensagem: `Cada ministério guarda até ${MAX_COMPRAS_ABERTAS} pedidos em aberto. Resolva alguns antes.` });
    const c = r.compra;
    avisar(r.avisar, {
      titulo: `🛒 Pedido de compra no ${r.ministerio}`,
      corpo: `${c.pedidoPor ?? 'Alguém'} pediu ${c.quantidade > 1 ? `${c.quantidade}× ` : ''}${c.item}${c.valorCentavos !== null ? ` (${reais(c.valorCentavos)})` : ''}.`,
      url: pagina(req.params), etiqueta: `compra-${c.id}`,
    });
    return res.code(201).send(c);
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/compras/:compraId', {
    schema: {
      summary: 'Mudar um pedido de compra (liderança)',
      description: 'Item, quantidade, valor, para quê e estado (pedido, aprovado, comprado, recusado). Mudar o estado guarda quem decidiu e avisa quem pediu; "comprado" guarda o dia.',
      tags: ['ministério'], operationId: 'mudarCompra', security: seguranca,
      params: ParamCompra, body: MudarCompra, response: { 200: CompraMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerCompra(tx, req.params.compraId);
      if (!antes || antes.ministerioId !== req.params.ministerioId) return 'nao' as const;
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.lideranca) return 'proibido' as const;
      const estado = req.body.estado ?? antes.estado;
      const mudou = estado !== antes.estado;
      await tx.update(ministerioCompras).set({
        item: req.body.item ?? antes.item, quantidade: req.body.quantidade ?? antes.quantidade,
        valorCentavos: req.body.valorCentavos !== undefined ? req.body.valorCentavos : antes.valorCentavos,
        motivo: req.body.motivo !== undefined ? req.body.motivo || null : antes.motivo, estado,
        ...(mudou ? { decididoPor: ctx.usuarioId, compradoEm: estado === 'comprado' ? diaLocal(new Date()) : null } : {}),
      }).where(eq(ministerioCompras.id, antes.id));
      const [dono] = await tx.select({ id: ministerioCompras.pedidoPor }).from(ministerioCompras).where(eq(ministerioCompras.id, antes.id));
      return { compra: (await lerCompra(tx, antes.id))!, ministerio: a.nome ?? 'ministério', avisar: mudou && dono?.id && dono.id !== ctx.usuarioId ? [dono.id] : [] };
    });
    if (r === 'nao') return res.code(404).send(semCompra);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    avisar(r.avisar, {
      titulo: `🛒 ${r.compra.item} ${FRASE[r.compra.estado]}`, corpo: `Seu pedido de compra no ${r.ministerio}${r.compra.decididoPor ? `, por ${r.compra.decididoPor}` : ''}.`,
      url: pagina(req.params), etiqueta: `compra-${r.compra.id}`,
    });
    return r.compra;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/compras/:compraId', {
    schema: {
      summary: 'Apagar um pedido de compra',
      description: 'A liderança apaga qualquer um; quem pediu apaga o próprio enquanto ninguém decidiu.',
      tags: ['ministério'], operationId: 'apagarCompra', security: seguranca,
      params: ParamCompra, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const apagados = await comContexto(app.banco, ctx, (tx) => tx.delete(ministerioCompras)
      .where(and(eq(ministerioCompras.id, req.params.compraId), eq(ministerioCompras.ministerioId, req.params.ministerioId)))
      .returning({ id: ministerioCompras.id }));
    if (!apagados.length) return res.code(404).send(semCompra);
    return res.code(204).send(null);
  });
};
