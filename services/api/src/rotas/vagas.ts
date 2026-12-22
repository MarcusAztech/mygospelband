import { Erro, ListaVagasAbertas, PegarVaga } from '@mgb/contratos';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { escalas, membros, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { comoChamar, dataPorExtenso } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { vagasAbertas } from '../servicos/vagas-abertas.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });

/** "Quero tocar": o membro vê as vagas que faltam nos encontros do ministério dele e pega uma. */
export const rotasVagas: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/vagas-abertas', {
    schema: {
      summary: 'Vagas abertas que eu posso pegar',
      description: 'Encontros dos próximos 30 dias dos meus ministérios com vaga cadastrada ainda sem ninguém, em que não estou escalado nem marquei que não posso.',
      tags: ['ministério'], operationId: 'listarVagasAbertas', security: seguranca,
      params: ParamIgreja, response: { 200: ListaVagasAbertas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => vagasAbertas(tx, ctx.igrejaId, ctx.usuarioId)) };
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/pegar-vaga', {
    schema: {
      summary: 'Pegar uma vaga que falta no encontro',
      description: 'Entra na escala já confirmado, se a vaga ainda falta e a conta toca esse instrumento. A liderança recebe aviso no celular.',
      tags: ['ministério'], operationId: 'pegarVaga', security: seguranca,
      params: ParamCulto, body: PegarVaga,
      response: { 201: z.object({ escalaId: z.uuid(), funcao: z.string() }), 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      // Trava o encontro: duas pessoas não levam a mesma última vaga.
      const travado = await tx.execute(sql`SELECT id FROM cultos WHERE id = ${req.params.cultoId} FOR UPDATE`);
      if (travado.rows.length === 0) return 'sumiu' as const;
      const [vaga] = await vagasAbertas(tx, ctx.igrejaId, ctx.usuarioId, new Date(), req.params.cultoId);
      const falta = vaga?.faltam.find((f) => f.funcao === req.body.funcao && f.possoPegar);
      if (!vaga || !falta) return 'fechou' as const;
      const [eu] = await tx.select({ id: membros.id, nome: usuarios.nome }).from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
      const [e] = await tx.insert(escalas).values({
        igrejaId: ctx.igrejaId, cultoId: vaga.cultoId, membroId: eu!.id, funcao: falta.funcao, confirmacao: 'confirmado',
      }).returning({ id: escalas.id });
      await auditar(tx, ctx, 'pegar_vaga', 'escalas', e!.id, { funcao: falta.funcao, culto: vaga.cultoId });
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      return { escalaId: e!.id, funcao: falta.funcao, vaga, nome: eu!.nome, lideres: lideres.map((l) => l.id).filter((id) => id !== ctx.usuarioId) };
    });
    if (r === 'sumiu') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    if (r === 'fechou') return res.code(409).send({ erro: 'vaga_fechada', mensagem: 'Essa vaga não está mais aberta para você.' });
    if (opcoes.push && r.lideres.length) {
      const nome = comoChamar({ tipo_evento: r.vaga.tipo as 'culto', titulo: r.vaga.titulo }).curto;
      void opcoes.push.avisar(r.lideres, {
        titulo: 'Vaga preenchida', corpo: `${r.nome} vai tocar ${r.funcao} no ${nome} de ${dataPorExtenso(r.vaga.data)}.`,
        url: `/culto/${r.vaga.cultoId}?igrejaId=${ctx.igrejaId}`, etiqueta: `vaga-${r.vaga.cultoId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da vaga não saiu'));
    }
    return res.code(201).send({ escalaId: r.escalaId, funcao: r.funcao });
  });
};
