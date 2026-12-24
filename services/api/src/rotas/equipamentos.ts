import { AtencaoDosMinisterios, AvisarDefeito, CadastrarEquipamento, Equipamento, Erro, ListaEquipamentos, MAX_EQUIPAMENTOS_MINISTERIO, MudarEquipamento } from '@mgb/contratos';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto } from '../db/cliente.js';
import { membros, ministerioEquipamentos, ministerios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { atencaoDosMinisterios, lerEquipamento, listarEquipamentos } from '../servicos/equipamentos.js';
import type { Push } from '../servicos/push.js';
import { csvDosEquipamentos } from '../servicos/planilha.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamEquipamento = ParamMinisterio.extend({ equipamentoId: z.uuid() });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const semEquipamento = { erro: 'nao_encontrado', mensagem: 'Equipamento não encontrado.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança cadastra e muda os equipamentos. Para avisar um defeito, use "Avisar defeito".' };

async function acesso(tx: Parameters<Parameters<typeof comContexto>[2]>[0], ministerioId: string) {
  const { rows: [a] } = await tx.execute<{ existe: boolean; dele: boolean; lideranca: boolean }>(sql`
    SELECT EXISTS (SELECT 1 FROM ministerios WHERE id = ${ministerioId}) AS existe,
      mgb_na_conversa(${ministerioId}) AS dele, mgb_lidera_ministerio(${ministerioId}) AS lideranca`);
  return a!;
}

/** Equipamentos do ministério: a liderança cadastra e cuida; quem é do ministério vê e avisa quando algo quebra. */
export const rotasEquipamentos: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/ministerios-atencao', {
    schema: {
      summary: 'O que pede atenção em cada ministério',
      description: 'Para a lista de ministérios: sugestões não lidas na caixinha e pedidos de compra esperando (só nos que a pessoa lidera) e equipamentos com defeito ou em conserto (nos que ela vê). Só vêm os ministérios com algo.',
      tags: ['ministério'], operationId: 'atencaoDosMinisterios', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: AtencaoDosMinisterios, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => atencaoDosMinisterios(tx));
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos', {
    schema: {
      summary: 'Equipamentos do ministério',
      description: 'Com defeito e em conserto primeiro, depois emprestados, depois os que estão ok. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'listarEquipamentos', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaEquipamentos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarEquipamentos(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos/planilha', {
    schema: {
      summary: 'Equipamentos do ministério em planilha (CSV)',
      description: 'Para abrir no Excel: nome, quantidade, estado, nota, quem mexeu por último e quando. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'planilhaEquipamentos', security: seguranca,
      params: ParamMinisterio, response: { 200: z.string().describe('CSV separado por ponto e vírgula'), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const l = await listarEquipamentos(tx, req.params.ministerioId);
      if (!l) return null;
      const [mi] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      return { csv: csvDosEquipamentos(l.itens), nome: mi?.nome ?? 'ministerio' };
    });
    if (!r) return res.code(404).send(semMinisterio);
    const arquivo = `equipamentos-${r.nome.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ministerio'}.csv`;
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${arquivo}"`).send(r.csv);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos', {
    schema: {
      summary: 'Cadastrar um equipamento (liderança)',
      description: `Nome e quantidade. Até ${MAX_EQUIPAMENTOS_MINISTERIO} por ministério.`,
      tags: ['ministério'], operationId: 'cadastrarEquipamento', security: seguranca,
      params: ParamMinisterio, body: CadastrarEquipamento, response: { 201: Equipamento, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const a = await acesso(tx, req.params.ministerioId);
      if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
      if (!a.lideranca) return 'proibido' as const;
      const [n] = await tx.select({ n: count() }).from(ministerioEquipamentos).where(eq(ministerioEquipamentos.ministerioId, req.params.ministerioId));
      if ((n?.n ?? 0) >= MAX_EQUIPAMENTOS_MINISTERIO) return 'cheio' as const;
      const [e] = await tx.insert(ministerioEquipamentos).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, nome: req.body.nome, quantidade: req.body.quantidade, alteradoPor: ctx.usuarioId,
      }).returning({ id: ministerioEquipamentos.id });
      return (await lerEquipamento(tx, e!.id))!;
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'cheio') return res.code(409).send({ erro: 'muitos_equipamentos', mensagem: `Cada ministério guarda até ${MAX_EQUIPAMENTOS_MINISTERIO} equipamentos.` });
    return res.code(201).send(r);
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos/:equipamentoId', {
    schema: {
      summary: 'Mudar um equipamento (liderança)',
      description: 'Nome, quantidade, estado (ok, defeito, conserto, emprestado), nota, se emprestado o dia para voltar, e de quantos em quantos meses revisar. Voltar para "ok" sem mandar nota limpa a nota; sair de "emprestado" limpa o dia; ligar a revisão sem nenhuma anterior começa a contar de hoje.',
      tags: ['ministério'], operationId: 'mudarEquipamento', security: seguranca,
      params: ParamEquipamento, body: MudarEquipamento, response: { 200: Equipamento, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerEquipamento(tx, req.params.equipamentoId);
      if (!antes || antes.ministerioId !== req.params.ministerioId) return 'nao' as const;
      if (!(await acesso(tx, req.params.ministerioId)).lideranca) return 'proibido' as const;
      const estado = req.body.estado ?? antes.estado;
      const devolverAte = estado !== 'emprestado' ? null : req.body.devolverAte !== undefined ? req.body.devolverAte : antes.devolverAte;
      const nota = req.body.nota !== undefined ? req.body.nota || null : estado === 'ok' && req.body.estado ? null : antes.nota;
      const cada = req.body.revisarCadaMeses !== undefined ? req.body.revisarCadaMeses : antes.revisarCadaMeses;
      const revisadoEm = cada === null ? antes.revisadoEm : antes.revisadoEm ?? diaLocal(new Date());
      await tx.update(ministerioEquipamentos).set({
        revisarCadaMeses: cada, revisadoEm,
        ...(cada !== antes.revisarCadaMeses ? { revisaoLembradaEm: null } : {}),
        nome: req.body.nome ?? antes.nome, quantidade: req.body.quantidade ?? antes.quantidade, estado, nota, alteradoPor: ctx.usuarioId,
        devolverAte,
        ...(devolverAte !== antes.devolverAte ? { lembradoEm: null } : {}),
      }).where(eq(ministerioEquipamentos.id, antes.id));
      return (await lerEquipamento(tx, antes.id))!;
    });
    if (r === 'nao') return res.code(404).send(semEquipamento);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos/:equipamentoId/revisado', {
    schema: {
      summary: 'Marcar a revisão como feita hoje (liderança)',
      description: 'Para equipamento com revisão periódica: a próxima passa a contar de hoje.',
      tags: ['ministério'], operationId: 'equipamentoRevisado', security: seguranca,
      params: ParamEquipamento, response: { 200: Equipamento, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerEquipamento(tx, req.params.equipamentoId);
      if (!antes || antes.ministerioId !== req.params.ministerioId) return 'nao' as const;
      if (!(await acesso(tx, req.params.ministerioId)).lideranca) return 'proibido' as const;
      if (!antes.revisarCadaMeses) return 'sem_revisao' as const;
      await tx.update(ministerioEquipamentos).set({ revisadoEm: diaLocal(new Date()), revisaoLembradaEm: null, alteradoPor: ctx.usuarioId })
        .where(eq(ministerioEquipamentos.id, antes.id));
      return (await lerEquipamento(tx, antes.id))!;
    });
    if (r === 'nao') return res.code(404).send(semEquipamento);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'sem_revisao') return res.code(409).send({ erro: 'sem_revisao', mensagem: 'Este equipamento não tem revisão periódica. Escolha de quantos em quantos meses revisar.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos/:equipamentoId/defeito', {
    schema: {
      summary: 'Avisar que um equipamento está com defeito',
      description: 'Qualquer pessoa do ministério. Marca "com defeito" com o que aconteceu, e a liderança recebe aviso no celular.',
      tags: ['ministério'], operationId: 'avisarDefeito', security: seguranca,
      params: ParamEquipamento, body: AvisarDefeito, response: { 200: Equipamento, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerEquipamento(tx, req.params.equipamentoId);
      if (!antes || antes.ministerioId !== req.params.ministerioId) return null;
      const { rows: [ok] } = await tx.execute<{ ok: boolean }>(sql`SELECT mgb_avisar_defeito(${antes.id}, ${req.body.nota}) AS ok`);
      if (!ok?.ok) return null;
      const [mi] = await tx.select({ nome: ministerios.nome, liderId: ministerios.liderId }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
      const quem = new Set([...lideres.map((l) => l.id), mi?.liderId].filter((x): x is string => !!x && x !== ctx.usuarioId));
      return { equipamento: (await lerEquipamento(tx, antes.id))!, ministerio: mi?.nome ?? 'ministério', quem: [...quem] };
    });
    if (!r) return res.code(404).send(semEquipamento);
    if (opcoes.push && r.quem.length) {
      void opcoes.push.avisar(r.quem, {
        titulo: `🔧 ${r.equipamento.nome} com defeito (${r.ministerio})`, corpo: r.equipamento.nota ?? 'Toque para ver.', escrito: !!r.equipamento.nota,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}&aba=recursos`, etiqueta: `equipamento-${r.equipamento.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push do defeito não saiu'));
    }
    return r.equipamento;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/equipamentos/:equipamentoId', {
    schema: {
      summary: 'Apagar um equipamento (liderança)',
      tags: ['ministério'], operationId: 'apagarEquipamento', security: seguranca,
      params: ParamEquipamento, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const apagados = await comContexto(app.banco, ctx, (tx) => tx.delete(ministerioEquipamentos)
      .where(and(eq(ministerioEquipamentos.id, req.params.equipamentoId), eq(ministerioEquipamentos.ministerioId, req.params.ministerioId)))
      .returning({ id: ministerioEquipamentos.id }));
    if (!apagados.length) return res.code(404).send(semEquipamento);
    return res.code(204).send(null);
  });
};
