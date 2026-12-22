import { ChamadaDeVagas, Erro, ListaVagasAbertas, PegarVaga, QuemPodePegar } from '@mgb/contratos';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { auditoria, escalas, igrejas, membros, usuarios } from '../db/esquema/index.js';
import type { EnviadorEmail } from '../auth/email.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { comoChamar, dataPorExtenso, mensagensDeVagaAberta } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { cultosEmRascunho } from '../servicos/rascunho.js';
import { quemPodePegar, vagasAbertas } from '../servicos/vagas-abertas.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });

/** "Quero tocar": o membro vê as vagas que faltam nos encontros do ministério dele e pega uma. */
export const rotasVagas: FastifyPluginAsyncZod<{ push?: Push; enviador: EnviadorEmail; urlPublica: string; segredo: string }> = async (app, opcoes) => {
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

  app.get('/igrejas/:igrejaId/cultos/:cultoId/quem-pode-pegar', {
    schema: {
      summary: 'Quem do ministério pode pegar as vagas que faltam (liderança)',
      description: 'Toca o instrumento, não está escalado e não marcou que não pode. Vazio quando o ministério não tem vagas cadastradas.',
      tags: ['ministério'], operationId: 'quemPodePegar', security: seguranca,
      params: ParamCulto, response: { 200: QuemPodePegar, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => quemPodePegar(tx, req.params.cultoId));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado ou já passou.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/chamar-vagas', {
    schema: {
      summary: 'Chamar quem pode pegar as vagas que faltam (liderança)',
      description: 'Avisa no celular e por e-mail (quem deixou os avisos ligados) cada pessoa que pode pegar uma vaga. Uma chamada por encontro a cada 6 horas.',
      tags: ['ministério'], operationId: 'chamarVagas', security: seguranca,
      params: ParamCulto, response: { 200: ChamadaDeVagas, 401: Erro, 403: Erro, 404: Erro, 422: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      await tx.execute(sql`SELECT id FROM cultos WHERE id = ${req.params.cultoId} FOR UPDATE`);
      const q = await quemPodePegar(tx, req.params.cultoId);
      if (!q) return 'sumiu' as const;
      if ((await cultosEmRascunho(tx, [q.culto.id])).size) return 'rascunho' as const;
      const pessoas = q.pessoas.filter((p) => p.usuarioId !== ctx.usuarioId);
      if (pessoas.length === 0) return 'ninguem' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'chamar_vagas'), eq(auditoria.entidadeId, q.culto.id), gte(auditoria.criadoEm, new Date(Date.now() - 6 * 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const contas = await tx.select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome, avisos: usuarios.avisosEmail })
        .from(usuarios).where(inArray(usuarios.id, pessoas.map((p) => p.usuarioId)));
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const [eu] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      const mensagens = mensagensDeVagaAberta({
        igreja: igreja?.nome ?? '', quemChama: eu?.nome ?? 'A liderança', igrejaId: ctx.igrejaId,
        culto: { id: q.culto.id, data: q.culto.data, local: q.culto.local, tipo_evento: q.culto.tipo, titulo: q.culto.titulo },
        pessoas: pessoas.flatMap((p) => {
          const c = contas.find((x) => x.id === p.usuarioId);
          return c?.avisos && c.email ? [{ usuario_id: c.id, email: c.email, nome: c.nome ?? p.nome, funcoes: p.funcoes }] : [];
        }),
        urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      await auditar(tx, ctx, 'chamar_vagas', 'cultos', q.culto.id, { pessoas: pessoas.length, faltam: q.faltam.map((f) => f.funcao) });
      return { q, pessoas, mensagens };
    });
    if (r === 'sumiu') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado ou já passou.' });
    if (r === 'rascunho') return res.code(422).send({ erro: 'em_rascunho', mensagem: 'Publique a escala antes de chamar gente para as vagas.' });
    if (r === 'ninguem') return res.code(422).send({ erro: 'ninguem_para_chamar', mensagem: 'Não há ninguém do ministério que possa pegar essas vagas.' });
    if (r === 'cedo') return res.code(429).send({ erro: 'chamado_agora', mensagem: 'Você já chamou para estas vagas há pouco. Dá para chamar de novo daqui a 6 horas.' });
    for (const m of r.mensagens) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'chamada de vaga não saiu por e-mail'));
    if (opcoes.push) {
      const nome = comoChamar({ tipo_evento: r.q.culto.tipo, titulo: r.q.culto.titulo }).no;
      for (const p of r.pessoas) {
        void opcoes.push.avisar([p.usuarioId], {
          titulo: 'Falta gente na escala', corpo: `Falta ${p.funcoes.join(' ou ')} ${nome} de ${dataPorExtenso(r.q.culto.data)}. Você pode?`,
          url: `/?igrejaId=${req.params.igrejaId}`, etiqueta: `vaga-${r.q.culto.id}`,
        }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da chamada de vaga não saiu'));
      }
    }
    return { avisados: r.pessoas.length, pessoas: r.pessoas.map((p) => p.nome) };
  });
};
