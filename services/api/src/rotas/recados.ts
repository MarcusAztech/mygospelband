import { AlterarRecado, CriarRecado, Erro, LeiturasDoRecado, ListaRecados, MarcarRecadosLidos, Reagir, ReacoesDoRecado, Recado } from '@mgb/contratos';
import { and, eq, gte, ne, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { comContexto } from '../db/cliente.js';
import { auditoria, igrejas, membros, recados, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { mensagensDoRecado } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { leiturasDoRecado, listarRecados, marcarRecadosLidos, reagirAoRecado } from '../servicos/recados.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamRecado = ParamIgreja.extend({ recadoId: z.uuid() });
const naoEncontrado = { erro: 'nao_encontrado', mensagem: 'Recado não encontrado.' };

/** Mural de recados: todo membro lê; a liderança escreve, fixa e apaga (o RLS garante o mesmo). */
export const rotasRecados: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string; push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/recados', {
    schema: {
      summary: 'Mural de recados da igreja',
      description: 'Fixados primeiro, depois do mais novo para o mais velho (até 30). Diz se a conta já leu cada um; para a liderança, quantas pessoas já leram.',
      tags: ['ministério'], operationId: 'listarRecados', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaRecados, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const lideranca = PAPEIS_GESTAO.includes(ctx.papel);
    return { itens: await comContexto(app.banco, ctx, (tx) => listarRecados(tx, 30, { euId: ctx.usuarioId, lideranca })) };
  });

  app.post('/igrejas/:igrejaId/recados/lidos', {
    schema: {
      summary: 'Marcar recados do mural como lidos',
      description: 'O app chama ao abrir o mural. Marcar de novo não muda a hora da primeira leitura.',
      tags: ['ministério'], operationId: 'marcarRecadosLidos', security: seguranca,
      params: ParamIgreja, body: MarcarRecadosLidos,
      response: { 200: z.object({ marcados: z.number().int() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const marcados = await comContexto(app.banco, ctx, (tx) => marcarRecadosLidos(tx, ctx.igrejaId, ctx.usuarioId, req.body.ids));
    return { marcados };
  });

  app.get('/igrejas/:igrejaId/recados/:recadoId/leituras', {
    schema: {
      summary: 'Quem já leu um recado (liderança)',
      description: 'Pessoas da igreja que já abriram o recado, da primeira à última, e quem ainda não abriu. Quem escreveu fica de fora.',
      tags: ['ministério'], operationId: 'leiturasDoRecado', security: seguranca,
      params: ParamRecado,
      response: { 200: LeiturasDoRecado, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => leiturasDoRecado(tx, ctx.igrejaId, req.params.recadoId));
    if (!r) return res.code(404).send(naoEncontrado);
    return r;
  });

  app.post('/igrejas/:igrejaId/recados', {
    schema: {
      summary: 'Deixar um recado no mural (liderança)',
      description: 'Com avisarPorEmail, manda também um e-mail para cada membro que deixou os avisos ligados (menos quem escreveu).',
      tags: ['ministério'], operationId: 'criarRecado', security: seguranca,
      params: ParamIgreja, body: CriarRecado,
      response: { 201: Recado, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const { recado, mensagens, celular } = await comContexto(app.banco, ctx, async (tx) => {
      const [r] = await tx.insert(recados).values({
        igrejaId: ctx.igrejaId, autorId: ctx.usuarioId, texto: req.body.texto, fixado: req.body.fixado,
      }).returning();
      await auditar(tx, ctx, 'criar', 'recados', r!.id, { texto: r!.texto, fixado: r!.fixado });
      const [eu] = await tx.select({ nome: usuarios.nome, avatar: usuarios.avatar }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      const recado = { id: r!.id, texto: r!.texto, fixado: r!.fixado, criadoEm: r!.criadoEm.toISOString(), autor: eu ?? null };
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const todos = await tx.select({ usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, avisos: usuarios.avisosEmail })
        .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(membros.igrejaId, ctx.igrejaId), ne(usuarios.id, ctx.usuarioId)));
      const celular = { ids: todos.map((p) => p.usuario_id), igreja: igreja!.nome };
      if (!req.body.avisarPorEmail) return { recado, mensagens: [], celular };
      const pessoas = todos.filter((p) => p.avisos).map(({ avisos: _, ...p }) => p);
      return {
        recado, celular,
        mensagens: mensagensDoRecado({
          igreja: igreja!.nome, autor: eu?.nome ?? 'A liderança', texto: r!.texto, pessoas,
          urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
        }),
      };
    });
    for (const m of mensagens) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'recado não saiu por e-mail'));
    if (opcoes.push && celular.ids.length) {
      const texto = recado.texto.replace(/\s+/g, ' ');
      void opcoes.push.avisar(celular.ids, {
        titulo: `${recado.fixado ? '📌 ' : ''}Recado de ${(recado.autor?.nome ?? 'a liderança').split(' ')[0]}`,
        corpo: texto.length > 140 ? `${texto.slice(0, 139)}…` : texto,
        url: `/recados?igrejaId=${ctx.igrejaId}`, etiqueta: `recado-${recado.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do recado não saiu'));
    }
    return res.code(201).send(recado);
  });

  app.post('/igrejas/:igrejaId/recados/:recadoId/reacao', {
    schema: {
      summary: 'Deixar ou tirar uma reação num recado do mural',
      description: 'Qualquer pessoa da igreja. Um dos emojis da lista (🙏 ❤️ 👍 🔥 🙌 😂); tocar de novo no mesmo tira. Não avisa no celular. Devolve as reações do recado.',
      tags: ['ministério'], operationId: 'reagirRecado', security: seguranca,
      params: ParamRecado, body: Reagir, response: { 200: ReacoesDoRecado, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => reagirAoRecado(tx, ctx.igrejaId, ctx.usuarioId, req.params.recadoId, req.body.emoji));
    if (!r) return res.code(404).send(naoEncontrado);
    return { recadoId: req.params.recadoId, reacoes: r };
  });

  app.post('/igrejas/:igrejaId/recados/:recadoId/lembrar', {
    schema: {
      summary: 'Lembrar quem ainda não abriu um recado (liderança)',
      description: 'Manda um aviso no celular para quem da igreja ainda não abriu o recado (menos quem escreveu e quem pede). '
        + 'Devolve quantas pessoas estavam faltando. Um lembrete por recado a cada 12 horas.',
      tags: ['ministério'], operationId: 'lembrarRecado', security: seguranca,
      params: ParamRecado,
      response: { 200: z.object({ avisados: z.number().int() }), 401: Erro, 403: Erro, 404: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [recado] = await tx.select().from(recados).where(eq(recados.id, req.params.recadoId)).for('update');
      if (!recado) return 'nao_encontrado' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'lembrar'), eq(auditoria.entidadeId, recado.id), gte(auditoria.criadoEm, new Date(Date.now() - 12 * 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const quem = await tx.execute<{ usuario_id: string }>(sql`
        select m.usuario_id from membros m
        where m.igreja_id = ${ctx.igrejaId} and m.usuario_id <> ${ctx.usuarioId}
          and m.usuario_id is distinct from ${recado.autorId}
          and not exists (select 1 from recados_lidos l where l.recado_id = ${recado.id} and l.usuario_id = m.usuario_id)`);
      const ids = quem.rows.map((q) => q.usuario_id);
      if (ids.length > 0) await auditar(tx, ctx, 'lembrar', 'recados', recado.id, { avisados: ids.length });
      return { ids, recado };
    });
    if (r === 'nao_encontrado') return res.code(404).send(naoEncontrado);
    if (r === 'cedo') return res.code(429).send({ erro: 'lembrado_agora', mensagem: 'Você já lembrou deste recado há pouco. Dá para lembrar de novo daqui a 12 horas.' });
    if (opcoes.push && r.ids.length) {
      const texto = r.recado.texto.replace(/\s+/g, ' ');
      void opcoes.push.avisar(r.ids, {
        titulo: '📌 Recado que você ainda não abriu',
        corpo: texto.length > 140 ? `${texto.slice(0, 139)}…` : texto,
        url: `/recados?igrejaId=${ctx.igrejaId}`, etiqueta: `recado-${r.recado.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'lembrete do recado não saiu'));
    }
    return { avisados: r.ids.length };
  });

  app.patch('/igrejas/:igrejaId/recados/:recadoId', {
    schema: {
      summary: 'Fixar ou soltar um recado (liderança)',
      tags: ['ministério'], operationId: 'alterarRecado', security: seguranca,
      params: ParamRecado, body: AlterarRecado,
      response: { 200: z.object({ fixado: z.boolean() }), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.update(recados).set({ fixado: req.body.fixado }).where(eq(recados.id, req.params.recadoId)).returning({ id: recados.id });
      if (r.length === 0) return false;
      await auditar(tx, ctx, req.body.fixado ? 'fixar' : 'soltar', 'recados', req.params.recadoId);
      return true;
    });
    if (!ok) return res.code(404).send(naoEncontrado);
    return { fixado: req.body.fixado };
  });

  app.delete('/igrejas/:igrejaId/recados/:recadoId', {
    schema: {
      summary: 'Apagar um recado (liderança)',
      tags: ['ministério'], operationId: 'apagarRecado', security: seguranca,
      params: ParamRecado,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(recados).where(eq(recados.id, req.params.recadoId)).returning({ texto: recados.texto });
      if (r.length === 0) return false;
      await auditar(tx, ctx, 'apagar', 'recados', req.params.recadoId, { texto: r[0]!.texto });
      return true;
    });
    if (!ok) return res.code(404).send(naoEncontrado);
    return res.code(204).send(null);
  });
};
