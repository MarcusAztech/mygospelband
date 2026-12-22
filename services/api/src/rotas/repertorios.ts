import {
  CobrancaEscala, Culto, DefinirRepertorio, Erro, ListaMinistracoes, ListaRepertorios, Repertorio, SalvarRepertorio,
} from '@mgb/contratos';
import { and, eq, gte, isNull, ne } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import type { Push } from '../servicos/push.js';
import { comContexto } from '../db/cliente.js';
import { auditoria, cultos, escalas, igrejas, membros, repertorios, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { comoChamar, dataPorExtenso, mensagensDoRepertorio } from '../servicos/avisos.js';
import { listarCultos } from '../servicos/ministerio.js';
import { gravarItens, itensValidos, listarRepertorios, ministracoesDe, podeMontar } from '../servicos/repertorios.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const ParamRepertorio = ParamIgreja.extend({ repertorioId: z.uuid() });
const itemInvalido = { erro: 'musica_invalida', mensagem: 'Alguma música, versão ou pessoa da lista não é da igreja. Atualize a página e tente de novo.' };
const semPermissao = { erro: 'sem_permissao', mensagem: 'Só a liderança e quem ministra neste encontro montam o repertório.' };
const semRepertorio = { erro: 'nao_encontrado', mensagem: 'Repertório pronto não encontrado.' };

export const rotasRepertorios: FastifyPluginAsyncZod<{ enviador: EnviadorEmail; urlPublica: string; segredo: string; push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.put('/igrejas/:igrejaId/cultos/:cultoId/repertorio', {
    schema: {
      summary: 'Define o repertório do culto, na ordem (liderança ou quem ministra)',
      description: 'Substitui a lista inteira. Aceita músicas do catálogo público e da igreja, com a versão de cada uma. '
        + 'Além da liderança, pode quem está escalado como ministro neste encontro e não recusou.',
      tags: ['ministério'], operationId: 'definirRepertorio', security: seguranca,
      params: ParamCulto, body: DefinirRepertorio,
      response: { 200: Culto, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const resultado = await comContexto(app.banco, ctx, async (tx) => {
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!c) return 'culto' as const;
      if (!(await podeMontar(tx, ctx, c.data, c.id))) return 'proibido' as const;
      if (!(await itensValidos(tx, req.body.itens))) return 'musica' as const;
      let [rep] = await tx.select().from(repertorios).where(eq(repertorios.cultoId, c.id));
      if (!rep) {
        [rep] = await tx.insert(repertorios)
          .values({ igrejaId: ctx.igrejaId, cultoId: c.id, nome: `Culto ${c.data.toISOString().slice(0, 10)}` }).returning();
      }
      await gravarItens(tx, ctx.igrejaId, rep!.id, req.body.itens);
      await auditar(tx, ctx, 'definir_repertorio', 'repertorios', rep!.id, req.body);
      return (await listarCultos(tx, c.data, c.data)).find((x) => x.id === c.id)!;
    });
    if (resultado === 'culto') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    if (resultado === 'proibido') return res.code(403).send(semPermissao);
    if (resultado === 'musica') return res.code(422).send(itemInvalido);
    return resultado;
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/repertorio/avisar', {
    schema: {
      summary: 'Avisa por e-mail a escala de que o repertório está pronto (liderança ou quem ministra)',
      description: 'Vai para quem está na escala e não recusou, menos quem mandou avisar. Devolve quantos foram avisados e o nome de quem '
        + 'não recebe e-mail (convidado ou avisos desligados). Um aviso por culto a cada hora.',
      tags: ['ministério'], operationId: 'avisarRepertorio', security: seguranca,
      params: ParamCulto,
      response: { 200: CobrancaEscala, 401: Erro, 403: Erro, 404: Erro, 422: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      // Trava o culto: dois toques seguidos não mandam o e-mail duas vezes.
      const [c] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId)).for('update');
      if (!c) return 'nao_encontrado' as const;
      if (!(await podeMontar(tx, ctx, c.data, c.id))) return 'proibido' as const;
      if (c.data <= new Date()) return 'passou' as const;
      const repertorio = (await listarCultos(tx, c.data, c.data)).find((x) => x.id === c.id)!.repertorio;
      if (repertorio.length === 0) return 'vazio' as const;
      const [recente] = await tx.select({ id: auditoria.id }).from(auditoria).where(and(
        eq(auditoria.acao, 'avisar_repertorio'), eq(auditoria.entidadeId, c.id), gte(auditoria.criadoEm, new Date(Date.now() - 3_600_000)),
      )).limit(1);
      if (recente) return 'cedo' as const;
      const escalados = await tx.select({
        usuario_id: usuarios.id, email: usuarios.email, nome: usuarios.nome, avisos: usuarios.avisosEmail, convidado: escalas.convidadoNome,
      }).from(escalas)
        .leftJoin(membros, eq(membros.id, escalas.membroId))
        .leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
        .where(and(eq(escalas.cultoId, c.id), ne(escalas.confirmacao, 'recusado'), eq(escalas.rascunho, false)));
      const outros = escalados.filter((p) => p.usuario_id !== ctx.usuarioId);
      const pessoas = outros.flatMap((p) => (p.usuario_id && p.email && p.nome && p.avisos ? [{ usuario_id: p.usuario_id, email: p.email, nome: p.nome }] : []));
      const semEmail = [...new Set(outros.flatMap((p) => (p.usuario_id && p.avisos && p.email ? [] : [p.nome ?? p.convidado ?? 'Convidado'])))];
      const [igreja] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, ctx.igrejaId));
      const mensagens = mensagensDoRepertorio({
        igreja: igreja?.nome ?? '', culto: { id: c.id, data: c.data, local: c.local, tipo_evento: c.tipo, titulo: c.titulo },
        repertorio, pessoas, urlPublica: opcoes.urlPublica, segredo: opcoes.segredo,
      });
      if (mensagens.length > 0) await auditar(tx, ctx, 'avisar_repertorio', 'cultos', c.id, { avisados: mensagens.length, data: c.data.toISOString() });
      return { mensagens, semEmail, paraPush: outros.flatMap((p) => (p.usuario_id ? [p.usuario_id] : [])), culto: c };
    });
    if (r === 'nao_encontrado') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Culto não encontrado.' });
    if (r === 'proibido') return res.code(403).send(semPermissao);
    if (r === 'passou') return res.code(422).send({ erro: 'ja_passou', mensagem: 'Esse encontro já passou.' });
    if (r === 'vazio') return res.code(422).send({ erro: 'sem_repertorio', mensagem: 'Salve o repertório antes de avisar a banda.' });
    if (r === 'cedo') return res.code(429).send({ erro: 'avisado_agora', mensagem: 'A banda já foi avisada há pouco. Dá para avisar de novo daqui a 1 hora.' });
    // Não segura a resposta; falha de e-mail vai para o log.
    for (const m of r.mensagens) void opcoes.enviador.enviar(m).catch((erro: unknown) => app.log.warn({ err: erro }, 'aviso de repertório não saiu'));
    // No aparelho vai para todos da escala que ligaram as notificações, mesmo quem desligou o e-mail.
    if (opcoes.push && r.paraPush.length) {
      void opcoes.push.avisar(r.paraPush, {
        titulo: 'Repertório pronto', corpo: `${comoChamar({ tipo_evento: r.culto.tipo, titulo: r.culto.titulo }).curto.replace(/^./, (l) => l.toUpperCase())} de ${dataPorExtenso(r.culto.data)}. Toque para ensaiar.`,
        url: `/ensaio/${r.culto.id}?igrejaId=${req.params.igrejaId}`, etiqueta: `repertorio-${r.culto.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do repertório não saiu'));
    }
    return { avisados: r.mensagens.length, semEmail: r.semEmail };
  });

  app.get('/igrejas/:igrejaId/minhas-ministracoes', {
    schema: {
      summary: 'Encontros em que eu ministro, com o repertório de cada um',
      description: 'Próximos 60 dias, só onde a pessoa está escalada como ministro e não recusou. Quem ministra monta o repertório desses encontros.',
      tags: ['ministério'], operationId: 'minhasMinistracoes', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaMinistracoes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => ministracoesDe(tx, ctx.usuarioId)) };
  });

  // ---------- Repertórios prontos ----------

  app.get('/igrejas/:igrejaId/repertorios', {
    schema: {
      summary: 'Repertórios prontos e os já usados em cultos',
      description: 'Os prontos têm cultoId nulo. Qualquer um serve de ponto de partida para outro culto.',
      tags: ['ministério'], operationId: 'listarRepertorios', security: seguranca,
      params: ParamIgreja,
      querystring: z.object({ limite: z.coerce.number().int().min(1).max(100).default(50) }),
      response: { 200: ListaRepertorios, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarRepertorios(tx, req.query.limite)) };
  });

  app.post('/igrejas/:igrejaId/repertorios', {
    schema: {
      summary: 'Salva um repertório pronto (liderança)',
      tags: ['ministério'], operationId: 'criarRepertorio', security: seguranca,
      params: ParamIgreja, body: SalvarRepertorio,
      response: { 201: Repertorio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await itensValidos(tx, req.body.itens))) return null;
      const [rep] = await tx.insert(repertorios).values({ igrejaId: ctx.igrejaId, nome: req.body.nome }).returning();
      await gravarItens(tx, ctx.igrejaId, rep!.id, req.body.itens);
      await auditar(tx, ctx, 'criar', 'repertorios', rep!.id, req.body);
      return (await listarRepertorios(tx, 1, rep!.id))[0]!;
    });
    return r ? res.code(201).send(r) : res.code(422).send(itemInvalido);
  });

  app.put('/igrejas/:igrejaId/repertorios/:repertorioId', {
    schema: {
      summary: 'Altera um repertório pronto (liderança)',
      description: 'O repertório de um culto muda pela rota do culto.',
      tags: ['ministério'], operationId: 'alterarRepertorio', security: seguranca,
      params: ParamRepertorio, body: SalvarRepertorio,
      response: { 200: Repertorio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const { repertorioId } = req.params;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await itensValidos(tx, req.body.itens))) return 'item' as const;
      const mudou = await tx.update(repertorios).set({ nome: req.body.nome })
        .where(and(eq(repertorios.id, repertorioId), isNull(repertorios.cultoId))).returning({ id: repertorios.id });
      if (!mudou.length) return null;
      await gravarItens(tx, ctx.igrejaId, repertorioId, req.body.itens);
      await auditar(tx, ctx, 'alterar', 'repertorios', repertorioId, req.body);
      return (await listarRepertorios(tx, 1, repertorioId))[0]!;
    });
    if (r === 'item') return res.code(422).send(itemInvalido);
    return r ?? res.code(404).send(semRepertorio);
  });

  app.delete('/igrejas/:igrejaId/repertorios/:repertorioId', {
    schema: {
      summary: 'Apaga um repertório pronto (liderança)',
      tags: ['ministério'], operationId: 'apagarRepertorio', security: seguranca,
      params: ParamRepertorio, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(repertorios)
        .where(and(eq(repertorios.id, req.params.repertorioId), isNull(repertorios.cultoId))).returning({ nome: repertorios.nome });
      if (r.length) await auditar(tx, ctx, 'apagar', 'repertorios', req.params.repertorioId, r[0]);
      return r.length > 0;
    });
    return ok ? res.code(204).send(null) : res.code(404).send(semRepertorio);
  });
};

