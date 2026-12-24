import { AlterarTarefa, CriarTarefa, Erro, ListaMinhasTarefas, ListaTarefas, MarcarTarefa, TarefaCulto } from '@mgb/contratos';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { cultos, membros, tarefasCulto } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { comoChamar, dataPorExtenso } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { listarTarefas, minhasTarefas } from '../servicos/tarefas.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamCulto = ParamIgreja.extend({ cultoId: z.uuid() });
const ParamTarefa = ParamIgreja.extend({ tarefaId: z.uuid() });
const ParamCopiar = ParamCulto.extend({ deCultoId: z.uuid() });
const cultoSumiu = { erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' };
const tarefaSumiu = { erro: 'nao_encontrado', mensagem: 'Tarefa não encontrada.' };
const pessoaDeFora = { erro: 'responsavel_invalido', mensagem: 'Essa pessoa não é da igreja.' };
const MAX_TAREFAS = 30;

async function ehDaIgreja(tx: Transacao, igrejaId: string, usuarioId: string) {
  const r = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  return r.length > 0;
}

/** Tarefas do encontro: todo membro vê; a liderança cria, muda e apaga; quem pode marca como feita. */
export const rotasTarefas: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  /** Avisa no celular quem ganhou uma tarefa (menos quem deu). Falha só vai para o log. */
  function avisarResponsavel(igrejaId: string, deQuem: string, para: string | null | undefined, texto: string, culto: { id: string; data: Date; tipo: 'culto' | 'ensaio' | 'evento'; titulo: string | null }) {
    if (!opcoes.push || !para || para === deQuem) return;
    const nome = comoChamar({ tipo_evento: culto.tipo, titulo: culto.titulo }).curto;
    void opcoes.push.avisar([para], {
      titulo: 'Tarefa para você', corpo: `${texto} (${nome} de ${dataPorExtenso(culto.data)})`, escrito: true,
      url: `/culto/${culto.id}?igrejaId=${igrejaId}`, etiqueta: `tarefas-${culto.id}`,
    }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da tarefa não saiu'));
  }

  app.get('/igrejas/:igrejaId/cultos/:cultoId/tarefas', {
    schema: {
      summary: 'Tarefas do encontro',
      description: 'Na ordem combinada. `possoMarcar` diz se a conta pode marcar cada uma como feita.',
      tags: ['ministério'], operationId: 'listarTarefas', security: seguranca,
      params: ParamCulto, response: { 200: ListaTarefas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => listarTarefas(tx, req.params.cultoId, { usuarioId: ctx.usuarioId, lideranca: PAPEIS_GESTAO.includes(ctx.papel) }));
    if (!itens) return res.code(404).send(cultoSumiu);
    return { itens };
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/tarefas', {
    schema: {
      summary: 'Criar uma tarefa no encontro (liderança)',
      description: 'Sem responsável, qualquer pessoa da escala pode marcar como feita. Com responsável, ele recebe um aviso no celular (se ligou as notificações).',
      tags: ['ministério'], operationId: 'criarTarefa', security: seguranca,
      params: ParamCulto, body: CriarTarefa, response: { 201: TarefaCulto, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [culto] = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo }).from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!culto) return 'culto' as const;
      if (req.body.responsavelId && !(await ehDaIgreja(tx, ctx.igrejaId, req.body.responsavelId))) return 'pessoa' as const;
      const [{ n, ordem }] = (await tx.execute<{ n: number; ordem: number }>(sql`SELECT count(*)::int AS n, coalesce(max(ordem) + 1, 0)::int AS ordem FROM tarefas_culto WHERE culto_id = ${culto.id}`)).rows as [{ n: number; ordem: number }];
      if (n >= MAX_TAREFAS) return 'cheio' as const;
      const [t] = await tx.insert(tarefasCulto).values({
        igrejaId: ctx.igrejaId, cultoId: culto.id, texto: req.body.texto, ordem, responsavelId: req.body.responsavelId ?? null,
      }).returning({ id: tarefasCulto.id });
      await auditar(tx, ctx, 'criar', 'tarefas_culto', t!.id, { texto: req.body.texto, culto: culto.id });
      const lista = await listarTarefas(tx, culto.id, { usuarioId: ctx.usuarioId, lideranca: true });
      return { tarefa: lista!.find((x) => x.id === t!.id)!, culto };
    });
    if (r === 'culto') return res.code(404).send(cultoSumiu);
    if (r === 'pessoa') return res.code(422).send(pessoaDeFora);
    if (r === 'cheio') return res.code(422).send({ erro: 'tarefas_demais', mensagem: `Um encontro tem no máximo ${MAX_TAREFAS} tarefas.` });
    avisarResponsavel(ctx.igrejaId, ctx.usuarioId, req.body.responsavelId, r.tarefa.texto, r.culto);
    return res.code(201).send(r.tarefa);
  });

  app.patch('/igrejas/:igrejaId/tarefas/:tarefaId', {
    schema: {
      summary: 'Mudar o texto, o responsável ou a ordem de uma tarefa (liderança)',
      tags: ['ministério'], operationId: 'alterarTarefa', security: seguranca,
      params: ParamTarefa, body: AlterarTarefa, response: { 200: TarefaCulto, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [antes] = await tx.select().from(tarefasCulto).where(eq(tarefasCulto.id, req.params.tarefaId));
      if (!antes) return 'tarefa' as const;
      if (req.body.responsavelId && !(await ehDaIgreja(tx, ctx.igrejaId, req.body.responsavelId))) return 'pessoa' as const;
      const mudou: Partial<typeof tarefasCulto.$inferInsert> = {};
      if (req.body.texto !== undefined) mudou.texto = req.body.texto;
      if (req.body.responsavelId !== undefined) mudou.responsavelId = req.body.responsavelId;
      if (req.body.ordem !== undefined) mudou.ordem = req.body.ordem;
      if (Object.keys(mudou).length) {
        await tx.update(tarefasCulto).set(mudou).where(eq(tarefasCulto.id, antes.id));
        await auditar(tx, ctx, 'alterar', 'tarefas_culto', antes.id, { ...mudou });
      }
      const [culto] = await tx.select({ id: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo }).from(cultos).where(eq(cultos.id, antes.cultoId));
      const lista = await listarTarefas(tx, antes.cultoId, { usuarioId: ctx.usuarioId, lideranca: true });
      const novoResp = req.body.responsavelId !== undefined && req.body.responsavelId !== antes.responsavelId ? req.body.responsavelId : null;
      return { tarefa: lista!.find((x) => x.id === antes.id)!, culto: culto!, novoResp };
    });
    if (r === 'tarefa') return res.code(404).send(tarefaSumiu);
    if (r === 'pessoa') return res.code(422).send(pessoaDeFora);
    avisarResponsavel(ctx.igrejaId, ctx.usuarioId, r.novoResp, r.tarefa.texto, r.culto);
    return r.tarefa;
  });

  app.delete('/igrejas/:igrejaId/tarefas/:tarefaId', {
    schema: {
      summary: 'Apagar uma tarefa (liderança)',
      tags: ['ministério'], operationId: 'apagarTarefa', security: seguranca,
      params: ParamTarefa, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(tarefasCulto).where(eq(tarefasCulto.id, req.params.tarefaId)).returning({ texto: tarefasCulto.texto });
      if (r.length === 0) return false;
      await auditar(tx, ctx, 'apagar', 'tarefas_culto', req.params.tarefaId, { texto: r[0]!.texto });
      return true;
    });
    if (!ok) return res.code(404).send(tarefaSumiu);
    return res.code(204).send(null);
  });

  app.put('/igrejas/:igrejaId/tarefas/:tarefaId/feita', {
    schema: {
      summary: 'Marcar ou desmarcar uma tarefa como feita',
      description: 'Pode marcar: o responsável, a liderança, ou quem está na escala quando a tarefa não tem responsável.',
      tags: ['ministério'], operationId: 'marcarTarefa', security: seguranca,
      params: ParamTarefa, body: MarcarTarefa, response: { 200: z.object({ feita: z.boolean() }), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const existe = (await tx.execute<{ id: string }>(sql`SELECT id FROM tarefas_culto WHERE id = ${req.params.tarefaId}`)).rows.length > 0;
      if (!existe) return 'tarefa' as const;
      const { rows } = await tx.execute<{ ok: boolean }>(sql`SELECT mgb_tarefa_marcar(${req.params.tarefaId}::uuid, ${req.body.feita}) AS ok`);
      if (!rows[0]?.ok) return 'proibido' as const;
      await auditar(tx, ctx, req.body.feita ? 'concluir' : 'reabrir', 'tarefas_culto', req.params.tarefaId);
      return 'ok' as const;
    });
    if (r === 'tarefa') return res.code(404).send(tarefaSumiu);
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Essa tarefa é de outra pessoa.' });
    return { feita: req.body.feita };
  });

  app.post('/igrejas/:igrejaId/cultos/:cultoId/tarefas/copiar/:deCultoId', {
    schema: {
      summary: 'Copiar as tarefas de outro encontro (liderança)',
      description: 'Traz os textos e os responsáveis, sem marcar nada como feito. Pula as que já existem com o mesmo texto.',
      tags: ['ministério'], operationId: 'copiarTarefas', security: seguranca,
      params: ParamCopiar, response: { 200: ListaTarefas, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, async (tx) => {
      const achados = await tx.select({ id: cultos.id }).from(cultos).where(sql`${cultos.id} IN (${req.params.cultoId}, ${req.params.deCultoId})`);
      if (achados.length < (req.params.cultoId === req.params.deCultoId ? 1 : 2)) return null;
      const { rows } = await tx.execute<{ id: string }>(sql`
        INSERT INTO tarefas_culto (igreja_id, culto_id, texto, ordem, responsavel_id)
        SELECT o.igreja_id, ${req.params.cultoId}, o.texto,
          coalesce((SELECT max(ordem) + 1 FROM tarefas_culto WHERE culto_id = ${req.params.cultoId}), 0) + row_number() OVER (ORDER BY o.ordem, o.criado_em) - 1,
          o.responsavel_id
        FROM tarefas_culto o
        WHERE o.culto_id = ${req.params.deCultoId}
          AND NOT EXISTS (SELECT 1 FROM tarefas_culto j WHERE j.culto_id = ${req.params.cultoId} AND lower(j.texto) = lower(o.texto))
        LIMIT ${MAX_TAREFAS}
        RETURNING id`);
      if (rows.length) await auditar(tx, ctx, 'copiar', 'tarefas_culto', req.params.cultoId, { de: req.params.deCultoId, quantas: rows.length });
      return listarTarefas(tx, req.params.cultoId, { usuarioId: ctx.usuarioId, lideranca: true });
    });
    if (!itens) return res.code(404).send(cultoSumiu);
    return { itens };
  });

  app.get('/igrejas/:igrejaId/eu/tarefas', {
    schema: {
      summary: 'Minhas tarefas dos próximos encontros',
      description: 'Até 14 dias: as tarefas no meu nome e as sem responsável dos encontros em que estou na escala.',
      tags: ['ministério'], operationId: 'minhasTarefas', security: seguranca,
      params: ParamIgreja, response: { 200: ListaMinhasTarefas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => minhasTarefas(tx, ctx.usuarioId)) };
  });
};
