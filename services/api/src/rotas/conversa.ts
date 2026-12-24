import {
  EditarMensagem, EncerrarEnquete, EnqueteDaMensagem, ListaEnquetesSemMeuVoto, Votar, ListaMensagensSalvas, SalvarMensagem,
  AvisoDaConversa, AvisoDaConversaFeito, arrobasDoTexto, chamaAEscala, BuscaConversa, EnquetesDaConversa, FaltamVotar, ListaMinhasEnquetesFechadas, DenunciaFeita, DenunciarMensagem, EnviarMensagem, Erro, FixarMensagem, ListaMencoes, mencionados, MensagemFixada, ListaConversas, ListaDenuncias, MensagemConversa, PaginaConversa, Reagir, ReacoesDaMensagem, ResolverDenuncia,
} from '@mgb/contratos';
import { and, eq, gte, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { auditoria, conversaDenuncias, conversaEnquetes, conversaMensagens, conversaReacoes, conversaSalvas, conversaVotos, conversaSilenciados, membros, ministerioMembros, ministerios, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { buscarNaConversa, enquetesDaConversa, minhasSalvas, lerConversa, listarConversas, listarDenuncias, mensagemFixada, minhasMencoes, quemLeAConversa, podeConversar, reacoesDe, umaMensagem, escaladosDoProximo, PRAZO_EDICAO_MS, enquetesDe, enquetesSemMeuVoto, faltamVotar, minhasEnquetesFechadas } from '../servicos/conversa.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMinisterio = ParamIgreja.extend({ ministerioId: z.uuid() });
const ParamMensagem = ParamIgreja.extend({ mensagemId: z.uuid() });
const ParamPessoa = ParamIgreja.extend({ usuarioId: z.uuid() });
const semMensagem = { erro: 'nao_encontrado', mensagem: 'Mensagem não encontrada.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança resolve denúncias.' };
const naoEncontrada = { erro: 'nao_encontrado', mensagem: 'Conversa não encontrada.' };
/** Só um aviso no celular por conversa a cada 2 minutos: quem está conversando não fica vibrando a cada linha. */
const SILENCIO_MS = 2 * 60_000;

/** Conversa do ministério: quem é do ministério e a liderança da igreja conversam; o resto da igreja não vê. */
export const rotasConversa: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/conversas', {
    schema: {
      summary: 'Conversas que eu posso abrir, com a última mensagem',
      tags: ['ministério'], operationId: 'listarConversas', security: seguranca,
      params: ParamIgreja, response: { 200: ListaConversas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarConversas(tx)) };
  });

  app.get('/igrejas/:igrejaId/eu/enquetes', {
    schema: {
      summary: 'Enquetes esperando o meu voto',
      description: 'Enquetes abertas dos últimos 14 dias, nas conversas que você pode abrir, em que você ainda não votou (menos as suas e as de quem você silenciou). As mais novas primeiro, até 10.',
      tags: ['ministério'], operationId: 'enquetesSemMeuVoto', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: ListaEnquetesSemMeuVoto, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => enquetesSemMeuVoto(tx, ctx.usuarioId)) };
  });

  app.get('/igrejas/:igrejaId/eu/enquetes-fechadas', {
    schema: {
      summary: 'Minhas enquetes que fecharam',
      description: 'Enquetes que você fez e que fecharam nos últimos 3 dias (encerradas à mão ou pelo prazo), com o resultado pronto para contar na conversa. As mais recentes primeiro, até 5.',
      tags: ['ministério'], operationId: 'minhasEnquetesFechadas', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: ListaMinhasEnquetesFechadas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => minhasEnquetesFechadas(tx, ctx.usuarioId)) };
  });

  app.get('/igrejas/:igrejaId/eu/mencoes', {
    schema: {
      summary: 'Mensagens que chamaram você por @nome ou responderam a você',
      description: 'Dos últimos 30 dias, nas conversas que você pode abrir, as mais novas primeiro (até 30). "@todos" conta quando veio da liderança. `tipo` diz se foi menção ou resposta a uma mensagem sua.',
      tags: ['ministério'], operationId: 'minhasMencoes', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: ListaMencoes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, async (tx) => {
      const [u] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
      return { itens: await minhasMencoes(tx, { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel), nome: u?.nome ?? '' }) };
    });
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/conversa', {
    schema: {
      summary: 'Mensagens da conversa do ministério',
      description: 'Até 50, da mais velha para a mais nova. `antes=<id>` traz as anteriores; `depois=<id>` só as que chegaram depois dessa (para ir atualizando).',
      tags: ['ministério'], operationId: 'lerConversa', security: seguranca,
      params: ParamMinisterio, querystring: z.object({ antes: z.uuid().optional(), depois: z.uuid().optional() }),
      response: { 200: PaginaConversa, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await podeConversar(tx, req.params.ministerioId))) return null;
      const [minha] = await minhaVaga(tx, req.params.ministerioId, ctx.usuarioId);
      const voltaEm = minha && !minha.muda && minha.ate && minha.ate.getTime() > Date.now() ? minha.ate.toISOString() : null;
      return { ...(await lerConversa(tx, req.params.ministerioId, eu, req.query)), avisoNoCelular: minha ? !minha.muda && !voltaEm : null, avisoVoltaEm: voltaEm };
    });
    if (!r) return res.code(404).send(naoEncontrada);
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/conversa/busca', {
    schema: {
      summary: 'Buscar nas mensagens da conversa do ministério',
      description: 'Até 30 mensagens que têm o termo, das mais novas para as mais velhas. Não diferencia maiúscula nem acento; ignora apagadas e quem você silenciou.',
      tags: ['ministério'], operationId: 'buscarNaConversa', security: seguranca,
      params: ParamMinisterio, querystring: z.object({ q: z.string().trim().min(2).max(100) }),
      response: { 200: BuscaConversa, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await podeConversar(tx, req.params.ministerioId))) return null;
      return { termo: req.query.q, itens: await buscarNaConversa(tx, req.params.ministerioId, eu, req.query.q) };
    });
    if (!r) return res.code(404).send(naoEncontrada);
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/conversa/enquetes', {
    schema: {
      summary: 'Enquetes da conversa do ministério',
      description: 'Até 30 enquetes, com os votos: as abertas primeiro, depois as encerradas, das mais novas para as mais velhas. Ignora apagadas e quem você silenciou.',
      tags: ['ministério'], operationId: 'enquetesDaConversa', security: seguranca,
      params: ParamMinisterio,
      response: { 200: EnquetesDaConversa, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => (await podeConversar(tx, req.params.ministerioId)
      ? { itens: await enquetesDaConversa(tx, req.params.ministerioId, eu) } : null));
    if (!r) return res.code(404).send(naoEncontrada);
    return r;
  });

  app.put('/igrejas/:igrejaId/ministerios/:ministerioId/conversa/aviso', {
    schema: {
      summary: 'Ligar ou desligar o aviso no celular desta conversa',
      description: 'Só para quem é do ministério. As mensagens continuam na conversa; só o aviso no celular para. Vale para todos os aparelhos. '
        + 'Com `horas`, desliga só por esse tempo e volta sozinho. Ser chamado por @nome continua avisando.',
      tags: ['ministério'], operationId: 'avisoDaConversa', security: seguranca,
      params: ParamMinisterio, body: AvisoDaConversa, response: { 200: AvisoDaConversaFeito, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const [minha] = await minhaVaga(tx, req.params.ministerioId, ctx.usuarioId);
      if (!minha) return false;
      const ate = !req.body.ligado && req.body.horas ? new Date(Date.now() + req.body.horas * 3_600_000) : null;
      await tx.update(ministerioMembros).set({ conversaMuda: !req.body.ligado && !ate, conversaMudaAte: ate }).where(eq(ministerioMembros.id, minha.id));
      return { ligado: req.body.ligado, voltaEm: ate?.toISOString() ?? null };
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Você não faz parte deste ministério.' });
    return ok;
  });

  app.put('/igrejas/:igrejaId/ministerios/:ministerioId/conversa/fixada', {
    schema: {
      summary: 'Fixa uma mensagem no topo da conversa do ministério (liderança)',
      description: 'Uma por conversa: fixar outra troca a anterior. mensagemId nulo tira. Mensagem apagada sai do topo sozinha.',
      tags: ['ministério'], operationId: 'fixarMensagem', security: seguranca,
      params: ParamMinisterio, body: FixarMensagem, response: { 200: MensagemFixada, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: true };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [mi] = await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!mi) return null;
      if (req.body.mensagemId) {
        const [m] = await tx.select({ id: conversaMensagens.id }).from(conversaMensagens)
          .where(and(eq(conversaMensagens.id, req.body.mensagemId), eq(conversaMensagens.ministerioId, mi.id), isNull(conversaMensagens.apagadaEm)));
        if (!m) return null;
      }
      await tx.update(ministerios).set({ mensagemFixadaId: req.body.mensagemId }).where(eq(ministerios.id, mi.id));
      await auditar(tx, ctx, req.body.mensagemId ? 'fixar' : 'desafixar', 'conversa_mensagens', req.body.mensagemId ?? mi.id, { ministerioId: mi.id, ministerio: mi.nome });
      return { fixada: await mensagemFixada(tx, mi.id, eu) };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Mensagem não encontrada nesta conversa.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/conversa', {
    schema: {
      summary: 'Mandar mensagem na conversa do ministério',
      description: 'Quem é do ministério recebe aviso no celular (no máximo um a cada 2 minutos por conversa). Quem for chamado por "@nome" (ou "@todos", só da liderança; ou "@escala", da liderança, que chama quem está escalado no próximo encontro do ministério) é avisado sempre, mesmo com o aviso desta conversa desligado. Com `respostaA`, a mensagem responde a outra desta conversa, e quem escreveu a original é avisado do mesmo jeito. Com `enquete`, o texto vira a pergunta e as opções (2 a 6) ficam para a conversa votar; com `enquete.prazoHoras`, ela fecha sozinha depois desse tempo.',
      tags: ['ministério'], operationId: 'mandarMensagem', security: seguranca,
      params: ParamMinisterio, body: EnviarMensagem, response: { 201: MensagemConversa, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await podeConversar(tx, req.params.ministerioId))) return null;
      // Resposta: a original precisa ser desta conversa e estar de pé; quem escreveu a original é avisado (se não silenciou quem responde).
      let respondido: string | null = null;
      if (req.body.respostaA) {
        const [orig] = await tx.select({ autorId: conversaMensagens.autorId }).from(conversaMensagens)
          .where(and(eq(conversaMensagens.id, req.body.respostaA), eq(conversaMensagens.ministerioId, req.params.ministerioId), isNull(conversaMensagens.apagadaEm)));
        if (!orig) return 'sem_original' as const;
        respondido = orig.autorId;
      }
      const anterior = (await tx.execute<{ criado_em: Date | string }>(sql`SELECT criado_em FROM conversa_mensagens
        WHERE ministerio_id = ${req.params.ministerioId} ORDER BY id DESC LIMIT 1`)).rows[0];
      const [m] = await tx.insert(conversaMensagens).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, autorId: ctx.usuarioId, texto: req.body.texto, respostaAId: req.body.respostaA ?? null,
      }).returning({ id: conversaMensagens.id });
      if (req.body.enquete) {
        await tx.insert(conversaEnquetes).values({ mensagemId: m!.id, igrejaId: ctx.igrejaId, opcoes: req.body.enquete.opcoes, multipla: req.body.enquete.multipla,
          ...(req.body.enquete.prazoHoras ? { encerraEm: new Date(Date.now() + req.body.enquete.prazoHoras * 3_600_000) } : {}) });
      }
      const avisar = !anterior || Date.now() - new Date(anterior.criado_em).getTime() > SILENCIO_MS;
      const para = avisar ? (await tx.select({ id: membros.usuarioId }).from(ministerioMembros)
        .innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
        .where(and(eq(ministerioMembros.ministerioId, req.params.ministerioId), eq(ministerioMembros.conversaMuda, false),
          sql`(${ministerioMembros.conversaMudaAte} IS NULL OR ${ministerioMembros.conversaMudaAte} <= now())`)))
        .map((p) => p.id).filter((id) => id !== ctx.usuarioId) : [];
      // Quem silenciou esta pessoa também não quer o aviso dela.
      const calados = para.length ? (await tx.execute<{ id: string }>(sql`SELECT id FROM mgb_quem_me_silenciou() AS id`)).rows.map((q) => q.id) : [];
      const [min] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      // "@nome" avisa a pessoa mesmo com o aviso da conversa desligado e dentro dos 2 minutos (quem silenciou o autor, não).
      const chamados = arrobasDoTexto(req.body.texto).length
        ? mencionados(req.body.texto, await quemLeAConversa(tx, req.params.ministerioId), { podeTodos: eu.lideranca }).map((p) => p.id) : [];
      // "@escala" (da liderança): quem está escalado no próximo encontro deste ministério.
      if (eu.lideranca && chamaAEscala(req.body.texto)) {
        for (const id of await escaladosDoProximo(tx, req.params.ministerioId)) if (!chamados.includes(id)) chamados.push(id);
      }
      const caladosMencao = chamados.length || respondido ? (await tx.execute<{ id: string }>(sql`SELECT id FROM mgb_quem_me_silenciou() AS id`)).rows.map((q) => q.id) : [];
      const mencionadosIds = chamados.filter((id) => id !== ctx.usuarioId && !caladosMencao.includes(id));
      const respondidos = respondido && respondido !== ctx.usuarioId && !caladosMencao.includes(respondido) && !mencionadosIds.includes(respondido) ? [respondido] : [];
      return {
        mensagem: (await umaMensagem(tx, m!.id, eu))!, ministerio: min?.nome ?? 'Ministério', mencionados: mencionadosIds, respondidos,
        para: para.filter((id) => !calados.includes(id) && !mencionadosIds.includes(id) && !respondidos.includes(id)),
      };
    });
    if (!r) return res.code(404).send(naoEncontrada);
    if (r === 'sem_original') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'A mensagem que você quer responder não está mais na conversa.' });
    const texto = req.body.texto.replace(/\s+/g, ' ');
    const curto = texto.length > 120 ? `${texto.slice(0, 117)}…` : texto;
    const autor = r.mensagem.autor?.nome.split(' ')[0] ?? 'Alguém';
    if (opcoes.push && r.mencionados.length) {
      void opcoes.push.avisar(r.mencionados, {
        titulo: `${autor} chamou você no ${r.ministerio}`, corpo: curto, escrito: true,
        url: `/conversa/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `conversa-mencao-${r.mensagem.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da menção não saiu'));
    }
    if (opcoes.push && r.respondidos.length) {
      void opcoes.push.avisar(r.respondidos, {
        titulo: `${autor} respondeu você no ${r.ministerio}`, corpo: curto, escrito: true,
        url: `/conversa/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `conversa-resposta-${r.mensagem.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da resposta não saiu'));
    }
    if (opcoes.push && r.para.length) {
      void opcoes.push.avisar(r.para, {
        titulo: r.ministerio, corpo: `${autor}: ${curto}`, escrito: true,
        url: `/conversa/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}${req.body.enquete ? '&enquetes=1' : ''}`, etiqueta: `conversa-${req.params.ministerioId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da conversa não saiu'));
    }
    return res.code(201).send(r.mensagem);
  });

  app.delete('/igrejas/:igrejaId/conversa/:mensagemId', {
    schema: {
      summary: 'Apagar uma mensagem (quem escreveu ou a liderança)',
      description: 'Some o texto; fica "mensagem apagada" no lugar.',
      tags: ['ministério'], operationId: 'apagarMensagem', security: seguranca,
      params: ParamMensagem, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const lideranca = PAPEIS_GESTAO.includes(ctx.papel);
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.update(conversaMensagens).set({ apagadaEm: new Date() })
        .where(and(eq(conversaMensagens.id, req.params.mensagemId), isNull(conversaMensagens.apagadaEm),
          lideranca ? undefined : eq(conversaMensagens.autorId, ctx.usuarioId)))
        .returning({ id: conversaMensagens.id });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send(semMensagem);
    return res.code(204).send(null);
  });

  app.patch('/igrejas/:igrejaId/conversa/:mensagemId', {
    schema: {
      summary: 'Corrigir uma mensagem minha na conversa',
      description: 'Só quem escreveu, até 1 hora depois de mandar, e se a mensagem não foi apagada. A mensagem passa a mostrar "editada". '
        + 'Não avisa ninguém de novo (nem quem for chamado por @nome no texto novo). Denúncias já feitas guardam o texto da hora da denúncia.',
      tags: ['ministério'], operationId: 'editarMensagem', security: seguranca,
      params: ParamMensagem, body: EditarMensagem, response: { 200: MensagemConversa, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const eu = { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) };
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ autorId: conversaMensagens.autorId, criadoEm: conversaMensagens.criadoEm, apagadaEm: conversaMensagens.apagadaEm, texto: conversaMensagens.texto })
        .from(conversaMensagens).where(eq(conversaMensagens.id, req.params.mensagemId)).for('update');
      if (!m || m.apagadaEm) return 'nao_encontrada' as const;
      if (m.autorId !== ctx.usuarioId) return 'proibido' as const;
      if (Date.now() - m.criadoEm.getTime() > PRAZO_EDICAO_MS) return 'prazo' as const;
      if (m.texto !== req.body.texto) {
        await tx.update(conversaMensagens).set({ texto: req.body.texto, editadaEm: new Date() }).where(eq(conversaMensagens.id, req.params.mensagemId));
      }
      return (await umaMensagem(tx, req.params.mensagemId, eu))!;
    });
    if (r === 'nao_encontrada') return res.code(404).send(semMensagem);
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem escreveu pode corrigir a mensagem.' });
    if (r === 'prazo') return res.code(422).send({ erro: 'prazo', mensagem: 'Passou 1 hora desde que a mensagem foi mandada. Dá para apagar e mandar de novo.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/conversa/:mensagemId/voto', {
    schema: {
      summary: 'Votar numa enquete da conversa',
      description: 'Troca o meu voto pelas opções dadas (posições, 0 = a primeira). Lista vazia tira o voto. Enquete de uma resposta só aceita uma opção. Quem lê a conversa vê quem votou em quê.',
      tags: ['ministério'], operationId: 'votarEnquete', security: seguranca,
      params: ParamMensagem, body: Votar, response: { 200: EnqueteDaMensagem, 401: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const opcoes = [...new Set(req.body.opcoes)];
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [e] = await tx.select({ opcoes: conversaEnquetes.opcoes, multipla: conversaEnquetes.multipla, encerradaEm: conversaEnquetes.encerradaEm, encerraEm: conversaEnquetes.encerraEm, apagadaEm: conversaMensagens.apagadaEm })
        .from(conversaEnquetes).innerJoin(conversaMensagens, eq(conversaMensagens.id, conversaEnquetes.mensagemId))
        .where(eq(conversaEnquetes.mensagemId, req.params.mensagemId));
      if (!e || e.apagadaEm) return 'nao_encontrada' as const;
      if (e.encerradaEm || (e.encerraEm && e.encerraEm.getTime() <= Date.now())) return 'encerrada' as const;
      if (opcoes.some((o) => o >= e.opcoes.length) || (!e.multipla && opcoes.length > 1)) return 'invalido' as const;
      await tx.delete(conversaVotos).where(and(eq(conversaVotos.mensagemId, req.params.mensagemId), eq(conversaVotos.usuarioId, ctx.usuarioId)));
      if (opcoes.length) {
        await tx.insert(conversaVotos).values(opcoes.map((opcao) => ({ igrejaId: ctx.igrejaId, mensagemId: req.params.mensagemId, usuarioId: ctx.usuarioId, opcao })));
      }
      return (await enquetesDe(tx, [req.params.mensagemId], ctx.usuarioId)).get(req.params.mensagemId)!;
    });
    if (r === 'nao_encontrada') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Enquete não encontrada.' });
    if (r === 'encerrada') return res.code(409).send({ erro: 'encerrada', mensagem: 'Essa enquete já foi encerrada.' });
    if (r === 'invalido') return res.code(422).send({ erro: 'opcao_invalida', mensagem: 'Essa enquete aceita uma resposta só, ou a opção não existe.' });
    return r;
  });

  app.patch('/igrejas/:igrejaId/conversa/:mensagemId/enquete', {
    schema: {
      summary: 'Encerrar, reabrir ou mudar o prazo de uma enquete da conversa',
      description: 'Quem fez a enquete ou a liderança. Encerrada, ninguém mais vota (nem tira o voto), e os votos continuam à mostra. Reabrir tira o prazo, se havia, a não ser que venha `prazoHoras`. Com `encerrada: false` e `prazoHoras`, a enquete (aberta ou reaberta) fecha sozinha daqui a tantas horas; `prazoHoras: null` tira o prazo. Não avisa no celular (com prazo, quem não votou recebe um lembrete sozinho nas últimas 12 horas, uma vez por prazo).',
      tags: ['ministério'], operationId: 'encerrarEnquete', security: seguranca,
      params: ParamMensagem, body: EncerrarEnquete, response: { 200: EnqueteDaMensagem, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { mensagemId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const atual = (await enquetesDe(tx, [mensagemId], ctx.usuarioId)).get(mensagemId);
      const [msg] = await tx.select({ apagadaEm: conversaMensagens.apagadaEm }).from(conversaMensagens).where(eq(conversaMensagens.id, mensagemId));
      if (!atual || !msg || msg.apagadaEm) return 'nao_encontrada' as const;
      if (!atual.podeEncerrar) return 'proibido' as const;
      const { encerrada, prazoHoras } = req.body;
      const prazo = prazoHoras === undefined ? {} : { encerraEm: prazoHoras === null ? null : new Date(Date.now() + prazoHoras * 3_600_000), lembreteAutoEm: null };
      if (encerrada && !atual.encerrada) {
        await tx.update(conversaEnquetes).set({ encerradaEm: sql`now()` }).where(eq(conversaEnquetes.mensagemId, mensagemId));
      } else if (!encerrada && (atual.encerrada || prazoHoras !== undefined)) {
        await tx.update(conversaEnquetes).set(atual.encerrada ? { encerradaEm: null, encerraEm: null, ...prazo } : prazo).where(eq(conversaEnquetes.mensagemId, mensagemId));
      }
      return (await enquetesDe(tx, [mensagemId], ctx.usuarioId)).get(mensagemId)!;
    });
    if (r === 'nao_encontrada') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Enquete não encontrada.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem fez a enquete ou a liderança pode encerrar.' });
    return r;
  });

  app.get('/igrejas/:igrejaId/conversa/:mensagemId/enquete/faltam', {
    schema: {
      summary: 'Quem ainda não votou numa enquete da conversa',
      description: 'Só quem fez a enquete ou a liderança. Quem é do ministério e ainda não votou (menos quem pergunta), por nome, e a hora do último lembrete.',
      tags: ['ministério'], operationId: 'faltamVotar', security: seguranca,
      params: ParamMensagem, response: { 200: FaltamVotar, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await faltamVotar(app.banco, ctx, req.params.mensagemId);
    if (r === 'nao_encontrada') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Enquete não encontrada.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem fez a enquete ou a liderança vê quem falta votar.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/conversa/:mensagemId/enquete/lembrar', {
    schema: {
      summary: 'Lembrar quem ainda não votou numa enquete da conversa',
      description: 'Quem fez a enquete ou a liderança. Manda um aviso no celular para quem é do ministério e ainda não votou (menos quem pede e quem silenciou quem pede). '
        + 'Devolve quantas pessoas foram lembradas. Um lembrete por enquete a cada 12 horas; enquete encerrada não lembra.',
      tags: ['ministério'], operationId: 'lembrarEnquete', security: seguranca,
      params: ParamMensagem, response: { 200: z.object({ avisados: z.number().int() }), 401: Erro, 403: Erro, 404: Erro, 409: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { mensagemId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [msg] = await tx.select({ ministerioId: conversaMensagens.ministerioId, texto: conversaMensagens.texto, apagadaEm: conversaMensagens.apagadaEm, nome: ministerios.nome })
        .from(conversaMensagens).innerJoin(ministerios, eq(ministerios.id, conversaMensagens.ministerioId)).where(eq(conversaMensagens.id, mensagemId));
      const e = (await enquetesDe(tx, [mensagemId], ctx.usuarioId)).get(mensagemId);
      if (!msg || msg.apagadaEm || !e) return 'nao_encontrada' as const;
      if (!e.podeEncerrar) return 'proibido' as const;
      if (e.encerrada) return 'encerrada' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(eq(auditoria.acao, 'lembrar'),
        eq(auditoria.entidade, 'conversa_enquetes'), eq(auditoria.entidadeId, mensagemId), gte(auditoria.criadoEm, new Date(Date.now() - 12 * 3_600_000)))).limit(1);
      if (recente) return 'cedo' as const;
      const { rows } = await tx.execute<{ id: string }>(sql`
        SELECT DISTINCT m.usuario_id AS id FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id
        WHERE mm.ministerio_id = ${msg.ministerioId} AND m.usuario_id <> ${ctx.usuarioId}
          AND NOT EXISTS (SELECT 1 FROM conversa_votos v WHERE v.mensagem_id = ${mensagemId} AND v.usuario_id = m.usuario_id)
          AND m.usuario_id NOT IN (SELECT q FROM mgb_quem_me_silenciou() AS q)`);
      const ids = rows.map((x) => x.id);
      if (ids.length) await auditar(tx, ctx, 'lembrar', 'conversa_enquetes', mensagemId, { avisados: ids.length, ministerio: msg.nome });
      return { ids, ministerioId: msg.ministerioId, ministerio: msg.nome, texto: msg.texto ?? '' };
    });
    if (r === 'nao_encontrada') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Enquete não encontrada.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem fez a enquete ou a liderança pode lembrar.' });
    if (r === 'encerrada') return res.code(409).send({ erro: 'encerrada', mensagem: 'Essa enquete já foi encerrada.' });
    if (r === 'cedo') return res.code(429).send({ erro: 'lembrado_agora', mensagem: 'Você já lembrou desta enquete há pouco. Dá para lembrar de novo daqui a 12 horas.' });
    if (opcoes.push && r.ids.length) {
      const texto = r.texto.replace(/\s+/g, ' ');
      void opcoes.push.avisar(r.ids, {
        titulo: `📊 Falta o seu voto no ${r.ministerio}`, corpo: texto.length > 120 ? `${texto.slice(0, 117)}…` : texto, escrito: true,
        url: `/conversa/${r.ministerioId}?igrejaId=${req.params.igrejaId}&enquetes=1`, etiqueta: `enquete-${mensagemId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'lembrete da enquete não saiu'));
    }
    return { avisados: r.ids.length };
  });

  app.get('/igrejas/:igrejaId/eu/salvas', {
    schema: {
      summary: 'Mensagens da conversa que você guardou',
      description: 'Só você vê o que guardou. Das guardadas mais novas para as mais velhas (até 100), nas conversas que você ainda abre. Mensagem apagada some da lista.',
      tags: ['ministério'], operationId: 'minhasMensagensSalvas', security: seguranca,
      params: ParamIgreja, response: { 200: ListaMensagensSalvas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => minhasSalvas(tx, { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) })) };
  });

  app.put('/igrejas/:igrejaId/conversa/:mensagemId/salva', {
    schema: {
      summary: 'Guardar ou tirar dos guardados uma mensagem da conversa',
      description: 'Para achar depois (ensaio, combinados, endereço). Só você vê. Guardar de novo não duplica. Mensagem apagada ou de conversa que você não abre dá 404.',
      tags: ['ministério'], operationId: 'salvarMensagem', security: seguranca,
      params: ParamMensagem, body: SalvarMensagem, response: { 200: SalvarMensagem, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { mensagemId } = req.params;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      if (!req.body.salva) {
        await tx.delete(conversaSalvas).where(and(eq(conversaSalvas.mensagemId, mensagemId), eq(conversaSalvas.usuarioId, ctx.usuarioId)));
        return true;
      }
      const [msg] = await tx.select({ id: conversaMensagens.id }).from(conversaMensagens)
        .where(and(eq(conversaMensagens.id, mensagemId), isNull(conversaMensagens.apagadaEm)));
      if (!msg) return false;
      await tx.insert(conversaSalvas).values({ igrejaId: ctx.igrejaId, mensagemId, usuarioId: ctx.usuarioId }).onConflictDoNothing();
      return true;
    });
    if (!ok) return res.code(404).send(semMensagem);
    return { salva: req.body.salva };
  });

  app.post('/igrejas/:igrejaId/conversa/:mensagemId/reacao', {
    schema: {
      summary: 'Deixar ou tirar uma reação numa mensagem',
      description: 'Um dos emojis da lista (🙏 ❤️ 👍 🔥 🙌 😂). Se a pessoa já deixou esse emoji, tocar de novo tira. Não avisa no celular. Devolve as reações da mensagem.',
      tags: ['ministério'], operationId: 'reagirMensagem', security: seguranca,
      params: ParamMensagem, body: Reagir, response: { 200: ReacoesDaMensagem, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const { mensagemId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [msg] = await tx.select({ id: conversaMensagens.id }).from(conversaMensagens)
        .where(and(eq(conversaMensagens.id, mensagemId), isNull(conversaMensagens.apagadaEm)));
      if (!msg) return null;
      const tirou = await tx.delete(conversaReacoes).where(and(eq(conversaReacoes.mensagemId, mensagemId),
        eq(conversaReacoes.usuarioId, ctx.usuarioId), eq(conversaReacoes.emoji, req.body.emoji))).returning({ e: conversaReacoes.emoji });
      if (tirou.length === 0) {
        await tx.insert(conversaReacoes).values({ igrejaId: ctx.igrejaId, mensagemId, usuarioId: ctx.usuarioId, emoji: req.body.emoji }).onConflictDoNothing();
      }
      return (await reacoesDe(tx, [mensagemId], ctx.usuarioId)).get(mensagemId) ?? [];
    });
    if (!r) return res.code(404).send(semMensagem);
    return { mensagemId, reacoes: r };
  });

  app.post('/igrejas/:igrejaId/conversa/:mensagemId/denuncia', {
    schema: {
      summary: 'Denunciar uma mensagem da conversa',
      description: 'Vai para a liderança da igreja, sem o nome de quem denunciou e fora da vista de quem escreveu. Denunciar de novo troca o motivo.',
      tags: ['ministério'], operationId: 'denunciarMensagem', security: seguranca,
      params: ParamMensagem, body: DenunciarMensagem, response: { 201: DenunciaFeita, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ autorId: conversaMensagens.autorId, texto: conversaMensagens.texto }).from(conversaMensagens)
        .where(and(eq(conversaMensagens.id, req.params.mensagemId), isNull(conversaMensagens.apagadaEm)));
      if (!m || m.autorId === ctx.usuarioId) return null;
      const motivo = req.body.motivo || null;
      const [nova] = await tx.insert(conversaDenuncias)
        .values({ igrejaId: ctx.igrejaId, mensagemId: req.params.mensagemId, denuncianteId: ctx.usuarioId, texto: m.texto, motivo })
        .onConflictDoUpdate({ target: [conversaDenuncias.mensagemId, conversaDenuncias.denuncianteId], set: { motivo, resolvidaEm: null } })
        .returning({ criadoEm: conversaDenuncias.criadoEm, alteradoEm: conversaDenuncias.alteradoEm });
      const lideranca = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, [...PAPEIS_GESTAO]), ne(membros.usuarioId, ctx.usuarioId)));
      return { para: lideranca.map((l) => l.id).filter((id) => id !== m.autorId), primeira: nova!.criadoEm.getTime() === nova!.alteradoEm.getTime() };
    });
    if (!r) return res.code(404).send(semMensagem);
    if (opcoes.push && r.para.length && r.primeira) {
      void opcoes.push.avisar(r.para, {
        titulo: 'Mensagem denunciada', corpo: 'Alguém denunciou uma mensagem na conversa do ministério. Veja e decida.',
        url: `/denuncias?igrejaId=${req.params.igrejaId}`, etiqueta: `denuncias-${req.params.igrejaId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da denúncia não saiu'));
    }
    return res.code(201).send({ temQuemVeja: r.para.length > 0 || PAPEIS_GESTAO.includes(ctx.papel) });
  });

  app.get('/igrejas/:igrejaId/denuncias', {
    schema: {
      summary: 'Mensagens denunciadas que faltam resolver (liderança)',
      tags: ['ministério'], operationId: 'listarDenuncias', security: seguranca,
      params: ParamIgreja, response: { 200: ListaDenuncias, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    if (!PAPEIS_GESTAO.includes(ctx.papel)) return res.code(403).send(soLideranca);
    return { itens: await comContexto(app.banco, ctx, (tx) => listarDenuncias(tx)) };
  });

  app.post('/igrejas/:igrejaId/denuncias/:mensagemId/resolver', {
    schema: {
      summary: 'Resolver as denúncias de uma mensagem (liderança)',
      description: '`apagar` some com a mensagem; sem ele, a mensagem fica. Ninguém da liderança resolve denúncia da própria mensagem.',
      tags: ['ministério'], operationId: 'resolverDenuncia', security: seguranca,
      params: ParamMensagem, body: ResolverDenuncia, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    if (!PAPEIS_GESTAO.includes(ctx.papel)) return res.code(403).send(soLideranca);
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.update(conversaDenuncias).set({ resolvidaEm: new Date() })
        .where(and(eq(conversaDenuncias.mensagemId, req.params.mensagemId), isNull(conversaDenuncias.resolvidaEm)))
        .returning({ id: conversaDenuncias.id });
      if (r.length && req.body.apagar) {
        await tx.update(conversaMensagens).set({ apagadaEm: new Date() })
          .where(and(eq(conversaMensagens.id, req.params.mensagemId), isNull(conversaMensagens.apagadaEm)));
      }
      return r.length > 0;
    });
    if (!ok) return res.code(404).send(semMensagem);
    return res.code(204).send(null);
  });

  app.put('/igrejas/:igrejaId/silenciados/:usuarioId', {
    schema: {
      summary: 'Silenciar uma pessoa na conversa',
      description: 'Só para mim: deixo de ver as mensagens e os avisos dela nesta igreja. Ela não fica sabendo.',
      tags: ['ministério'], operationId: 'silenciarPessoa', security: seguranca,
      params: ParamPessoa, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ id: membros.id }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, req.params.usuarioId), ne(membros.usuarioId, ctx.usuarioId)));
      if (!m) return false;
      await tx.insert(conversaSilenciados).values({ igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, silenciadoId: req.params.usuarioId }).onConflictDoNothing();
      return true;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Pessoa não encontrada nesta igreja.' });
    return res.code(204).send(null);
  });

  app.delete('/igrejas/:igrejaId/silenciados/:usuarioId', {
    schema: {
      summary: 'Voltar a ver as mensagens de uma pessoa',
      tags: ['ministério'], operationId: 'ouvirPessoa', security: seguranca,
      params: ParamPessoa, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    await comContexto(app.banco, ctx, (tx) => tx.delete(conversaSilenciados)
      .where(and(eq(conversaSilenciados.igrejaId, ctx.igrejaId), eq(conversaSilenciados.usuarioId, ctx.usuarioId), eq(conversaSilenciados.silenciadoId, req.params.usuarioId))));
    return res.code(204).send(null);
  });
};

/** A linha da pessoa no ministério (se ela participa), com o aviso da conversa. */
function minhaVaga(tx: Transacao, ministerioId: string, usuarioId: string) {
  return tx.select({ id: ministerioMembros.id, muda: ministerioMembros.conversaMuda, ate: ministerioMembros.conversaMudaAte }).from(ministerioMembros)
    .innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
    .where(and(eq(ministerioMembros.ministerioId, ministerioId), eq(membros.usuarioId, usuarioId)));
}
