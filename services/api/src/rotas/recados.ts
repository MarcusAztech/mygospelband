import { AlterarRecado, CriarRecado, Erro, LeiturasDoRecado, ListaRecados, FiltroRecados, MarcarRecadosLidos, Reagir, ReacoesDoRecado, Recado, RecadoAlterado } from '@mgb/contratos';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { comContexto } from '../db/cliente.js';
import { auditoria, ministerios, recados, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import type { Push } from '../servicos/push.js';
import { alcancaOMembro, leiturasDoRecado, listarRecados, mandarAvisosDoRecado, marcarRecadosLidos, prepararAvisosDoRecado, reagirAoRecado } from '../servicos/recados.js';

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
      description: 'Fixados primeiro, depois do mais novo para o mais velho (até 30). Diz se a conta já leu cada um; para a liderança, quantas pessoas já leram. '
        + 'Com `busca` (pedaço do texto), `antes` (o `criadoEm` do último recado visto, para ver os mais antigos) ou `ministerioId` (só os recados daquele ministério), vai só pela data.',
      tags: ['ministério'], operationId: 'listarRecados', security: seguranca,
      params: ParamIgreja, querystring: FiltroRecados,
      response: { 200: ListaRecados, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const lideranca = PAPEIS_GESTAO.includes(ctx.papel);
    return { itens: await comContexto(app.banco, ctx, (tx) => listarRecados(tx, 30, { euId: ctx.usuarioId, lideranca, ...req.query })) };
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
      description: 'Com avisarPorEmail, manda também um e-mail para cada membro que deixou os avisos ligados (menos quem escreveu). '
        + 'Com publicarEm (até 60 dias), o recado fica agendado: só a liderança vê até a hora, e o aviso no celular (e o e-mail) sai nessa hora. '
        + 'Com ministerioId, o recado é só para aquele ministério: só quem é dele (e a liderança) vê e recebe o aviso.',
      tags: ['ministério'], operationId: 'criarRecado', security: seguranca,
      params: ParamIgreja, body: CriarRecado,
      response: { 201: Recado, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const publicarEm = req.body.publicarEm ? new Date(req.body.publicarEm) : null;
    const agendado = !!publicarEm && publicarEm.getTime() > Date.now() + 60_000;
    if (publicarEm && publicarEm.getTime() > Date.now() + 60 * 86_400_000) {
      return res.code(422).send({ erro: 'longe_demais', mensagem: 'Dá para agendar um recado para até 60 dias.' });
    }
    const feito = await comContexto(app.banco, ctx, async (tx) => {
      const [min] = req.body.ministerioId
        ? await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios).where(and(eq(ministerios.id, req.body.ministerioId), eq(ministerios.igrejaId, ctx.igrejaId)))
        : [];
      if (req.body.ministerioId && !min) return null;
      const [r] = await tx.insert(recados).values({
        igrejaId: ctx.igrejaId, autorId: ctx.usuarioId, texto: req.body.texto, fixado: req.body.fixado, ministerioId: min?.id ?? null,
        ...(agendado ? { publicarEm, avisoPendente: true, avisoEmail: req.body.avisarPorEmail } : {}),
      }).returning();
      await auditar(tx, ctx, 'criar', 'recados', r!.id, { texto: r!.texto, fixado: r!.fixado, ...(agendado ? { agendadoPara: publicarEm!.toISOString() } : {}), ...(min ? { ministerio: min.nome } : {}) });
      const [eu] = await tx.select({ nome: usuarios.nome, avatar: usuarios.avatar }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      const recado: Recado = {
        id: r!.id, texto: r!.texto, fixado: r!.fixado, criadoEm: (agendado ? publicarEm! : r!.criadoEm).toISOString(), autor: eu ?? null,
        ...(agendado ? { agendadoPara: publicarEm!.toISOString() } : {}),
        ...(min ? { ministerio: min } : {}),
      };
      const avisos = agendado ? null : await prepararAvisosDoRecado(tx, {
        igrejaId: ctx.igrejaId, recadoId: r!.id, email: req.body.avisarPorEmail, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      return { recado, avisos };
    });
    if (!feito) return res.code(422).send({ erro: 'ministerio_invalido', mensagem: 'Esse ministério não é desta igreja.' });
    const { recado, avisos } = feito;
    if (avisos) mandarAvisosDoRecado(avisos, { enviador: opcoes.enviador, push: opcoes.push, log: (msg, erro) => app.log.warn({ err: erro }, msg) });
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
      response: { 200: z.object({ avisados: z.number().int() }), 401: Erro, 403: Erro, 404: Erro, 409: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [recado] = await tx.select().from(recados).where(eq(recados.id, req.params.recadoId)).for('update');
      if (!recado) return 'nao_encontrado' as const;
      if (recado.publicarEm && recado.publicarEm.getTime() > Date.now()) return 'agendado' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'lembrar'), eq(auditoria.entidadeId, recado.id), gte(auditoria.criadoEm, new Date(Date.now() - 12 * 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const quem = await tx.execute<{ usuario_id: string }>(sql`
        select m.usuario_id from membros m
        where m.igreja_id = ${ctx.igrejaId} and m.usuario_id <> ${ctx.usuarioId}
          and ${alcancaOMembro(recado.ministerioId, { id: sql`m.id`, papel: sql`m.papel` })}
          and m.usuario_id is distinct from ${recado.autorId}
          and not exists (select 1 from recados_lidos l where l.recado_id = ${recado.id} and l.usuario_id = m.usuario_id)`);
      const ids = quem.rows.map((q) => q.usuario_id);
      if (ids.length > 0) await auditar(tx, ctx, 'lembrar', 'recados', recado.id, { avisados: ids.length });
      return { ids, recado };
    });
    if (r === 'nao_encontrado') return res.code(404).send(naoEncontrado);
    if (r === 'agendado') return res.code(409).send({ erro: 'agendado', mensagem: 'Esse recado ainda não foi publicado.' });
    if (r === 'cedo') return res.code(429).send({ erro: 'lembrado_agora', mensagem: 'Você já lembrou deste recado há pouco. Dá para lembrar de novo daqui a 12 horas.' });
    if (opcoes.push && r.ids.length) {
      const texto = r.recado.texto.replace(/\s+/g, ' ');
      void opcoes.push.avisar(r.ids, {
        titulo: '📌 Recado que você ainda não abriu',
        corpo: texto.length > 140 ? `${texto.slice(0, 139)}…` : texto, escrito: true,
        url: `/recados?igrejaId=${ctx.igrejaId}`, etiqueta: `recado-${r.recado.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'lembrete do recado não saiu'));
    }
    return { avisados: r.ids.length };
  });

  app.patch('/igrejas/:igrejaId/recados/:recadoId', {
    schema: {
      summary: 'Mudar um recado: fixar, corrigir o texto, reagendar ou publicar agora (liderança)',
      description: 'Corrigir o texto não avisa ninguém de novo. A hora só muda enquanto o recado ainda está agendado (senão 409): '
        + 'outra hora futura (até 60 dias) ou `publicarEm: null` para publicar agora, o que manda o aviso no celular (e o e-mail, se foi pedido).',
      tags: ['ministério'], operationId: 'alterarRecado', security: seguranca,
      params: ParamRecado, body: AlterarRecado,
      response: { 200: RecadoAlterado, 401: Erro, 403: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const { fixado, texto, publicarEm } = req.body;
    const nova = publicarEm ? new Date(publicarEm) : null;
    if (nova && (nova.getTime() <= Date.now() + 60_000 || nova.getTime() > Date.now() + 60 * 86_400_000)) {
      return res.code(422).send({ erro: 'hora_invalida', mensagem: 'Escolha uma hora daqui a pouco até 60 dias. Para sair já, publique agora.' });
    }
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [atual] = await tx.select().from(recados).where(eq(recados.id, req.params.recadoId)).for('update');
      if (!atual) return 'nao_encontrado' as const;
      if (publicarEm !== undefined && !atual.avisoPendente) return 'ja_saiu' as const;
      const agora = publicarEm === null;
      const [depois] = await tx.update(recados).set({
        ...(fixado !== undefined ? { fixado } : {}),
        ...(texto !== undefined ? { texto } : {}),
        ...(nova ? { publicarEm: nova } : {}),
        ...(agora ? { publicarEm: sql`now()`, avisoPendente: false } : {}),
      }).where(eq(recados.id, atual.id)).returning();
      if (fixado !== undefined && fixado !== atual.fixado) await auditar(tx, ctx, fixado ? 'fixar' : 'soltar', 'recados', atual.id);
      if (texto !== undefined && texto !== atual.texto) await auditar(tx, ctx, 'editar', 'recados', atual.id);
      if (nova) await auditar(tx, ctx, 'reagendar', 'recados', atual.id, { agendadoPara: nova.toISOString() });
      const avisos = agora ? await prepararAvisosDoRecado(tx, { igrejaId: ctx.igrejaId, recadoId: atual.id, email: atual.avisoEmail, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo }) : null;
      if (agora) await auditar(tx, ctx, 'publicar', 'recados', atual.id);
      const agendadoPara = depois!.publicarEm && depois!.publicarEm.getTime() > Date.now() ? depois!.publicarEm.toISOString() : null;
      return { saida: { fixado: depois!.fixado, texto: depois!.texto, agendadoPara }, avisos };
    });
    if (r === 'nao_encontrado') return res.code(404).send(naoEncontrado);
    if (r === 'ja_saiu') return res.code(409).send({ erro: 'ja_publicado', mensagem: 'Esse recado já foi publicado; a hora não muda mais.' });
    if (r.avisos) mandarAvisosDoRecado(r.avisos, { enviador: opcoes.enviador, push: opcoes.push, log: (msg, erro) => app.log.warn({ err: erro }, msg) });
    return r.saida;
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
