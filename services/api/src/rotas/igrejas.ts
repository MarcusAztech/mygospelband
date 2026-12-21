import {
  AceitarConvite, Convite, CriarConvite, CriarIgreja, Erro, IdentidadeIgreja, IgrejaCriada, ListaMembros,
} from '@mgb/contratos';
import { asc, eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { auditoria, convites, igrejas, membros, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { gerarCodigoConvite, paraSubdominio, sufixoAleatorio } from '../servicos/texto.js';

const ParamIgreja = z.object({ igrejaId: z.uuid() });
const seguranca = [{ bearer: [] }];

export const rotasIgrejas: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.post('/igrejas', {
    schema: {
      summary: 'Cria uma igreja; quem cria vira líder do ministério de louvor',
      tags: ['igrejas'],
      operationId: 'criarIgreja',
      security: seguranca,
      body: CriarIgreja,
      response: { 201: IgrejaCriada, 401: Erro },
    },
  }, async (req, res) => {
    const base = paraSubdominio(req.body.nome);
    // Tenta o nome limpo; se já existe, acrescenta um sufixo curto.
    for (const subdominio of [base, `${base}-${sufixoAleatorio()}`, `${base}-${sufixoAleatorio()}`]) {
      try {
        const id = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
          const r = await tx.execute<{ id: string }>(sql`select mgb_criar_igreja(${req.body.nome}, ${subdominio}) as id`);
          return r.rows[0]!.id;
        });
        return res.code(201).send({ id, nome: req.body.nome, subdominio });
      } catch (e) {
        if ((e as { cause?: { code?: string } }).cause?.code !== '23505') throw e;
      }
    }
    throw new Error('Não consegui gerar um subdomínio livre.');
  });

  app.post('/igrejas/:igrejaId/convites', {
    schema: {
      summary: 'Gera um código de convite para a igreja (só liderança)',
      description: 'O código vale para várias pessoas até vencer. Feito para mandar no grupo do ministério.',
      tags: ['igrejas'],
      operationId: 'criarConvite',
      security: seguranca,
      params: ParamIgreja,
      body: CriarConvite,
      response: { 201: Convite, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const expiraEm = new Date(Date.now() + req.body.validadeDias * 86_400_000);
    const convite = await comContexto(app.banco, ctx, async (tx) => {
      const [linha] = await tx.insert(convites)
        .values({ igrejaId: ctx.igrejaId, codigo: gerarCodigoConvite(), papel: req.body.papel, expiraEm })
        .returning();
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: 'criar', entidade: 'convites',
        entidadeId: linha!.id, depois: { papel: linha!.papel, expiraEm }, via: 'api',
      });
      return linha!;
    });
    return res.code(201).send({ codigo: convite.codigo, papel: convite.papel, expiraEm: convite.expiraEm.toISOString() });
  });

  app.put('/igrejas/:igrejaId/identidade', {
    schema: {
      summary: 'Define a cor da igreja (só liderança)',
      description: 'O app tira a cor da logo e manda aqui; os membros passam a ver o app com essa cor. null volta ao padrão.',
      tags: ['igrejas'],
      operationId: 'definirIdentidadeIgreja',
      security: seguranca,
      params: ParamIgreja,
      body: IdentidadeIgreja,
      response: { 200: IdentidadeIgreja, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const cor = req.body.cor?.toUpperCase() ?? null;
    await comContexto(app.banco, ctx, async (tx) => {
      await tx.update(igrejas).set({ cor }).where(eq(igrejas.id, ctx.igrejaId));
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: 'alterar', entidade: 'igrejas',
        entidadeId: ctx.igrejaId, depois: { cor }, via: 'api',
      });
    });
    return { cor };
  });

  app.post('/convites/aceitar', {
    schema: {
      summary: 'Entra numa igreja com o código de convite',
      tags: ['igrejas'],
      operationId: 'aceitarConvite',
      security: seguranca,
      body: AceitarConvite,
      response: { 200: z.object({ igrejaId: z.uuid() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const igrejaId = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
      const r = await tx.execute<{ id: string | null }>(sql`select mgb_aceitar_convite(${req.body.codigo}) as id`);
      return r.rows[0]?.id ?? null;
    });
    if (!igrejaId) {
      return res.code(404).send({ erro: 'convite_invalido', mensagem: 'Convite não encontrado ou vencido. Peça um novo ao líder.' });
    }
    return { igrejaId };
  });

  app.get('/igrejas/:igrejaId/membros', {
    schema: {
      summary: 'Lista os membros da igreja',
      tags: ['igrejas'],
      operationId: 'listarMembros',
      security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaMembros, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) =>
      tx.select({
        id: membros.id, usuarioId: membros.usuarioId, nome: usuarios.nome,
        papel: membros.papel, instrumentos: membros.instrumentos, avatar: usuarios.avatar,
      })
        .from(membros)
        .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(eq(membros.igrejaId, ctx.igrejaId))
        .orderBy(asc(usuarios.nome)));
    return { itens };
  });
};
