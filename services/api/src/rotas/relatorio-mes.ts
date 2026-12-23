import { Erro, mesDe, RelatorioMesMinisterio } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { exigirIgreja } from '../servicos/acesso.js';
import { acessoAoMinisterio } from '../servicos/metas-ministerio.js';
import { csvDoRelatorioMes } from '../servicos/planilha.js';
import { relatorioDoMes } from '../servicos/relatorio-mes.js';

const seguranca = [{ bearer: [] }];
const Params = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const Query = z.object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('AAAA-MM; sem ele, o mês atual') });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança do ministério vê o relatório do mês.' };
const foraDoPrazo = { erro: 'mes_invalido', mensagem: 'Escolha um mês dos últimos 12, até o atual.' };

async function gerar(tx: Transacao, ministerioId: string, mes: string) {
  const a = await acessoAoMinisterio(tx, ministerioId);
  if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
  if (!a.lideranca) return 'proibido' as const;
  const r = await relatorioDoMes(tx, ministerioId, mes);
  return r ?? ('nao' as const);
}

/** Relatório do mês do ministério, para a liderança, em JSON e em planilha. */
export const rotasRelatorioMes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/relatorio-mes', {
    schema: {
      summary: 'Relatório do mês do ministério (liderança)',
      description: 'Escala do mês (encontros, pessoas, confirmadas, recusas, presença, vagas completas, nota do "como foi"), "Cheguei" marcados, '
        + 'quem entrou, metas cumpridas e em andamento, e como estão agora os equipamentos e os primeiros passos, com frases prontas. Últimos 12 meses.',
      tags: ['ministério'], operationId: 'relatorioDoMesMinisterio', security: seguranca,
      params: Params, querystring: Query, response: { 200: RelatorioMesMinisterio, 400: Erro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => gerar(tx, req.params.ministerioId, req.query.mes ?? mesDe(new Date())));
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'fora') return res.code(400).send(foraDoPrazo);
    return r;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/relatorio-mes/planilha', {
    schema: {
      summary: 'Relatório do mês do ministério em planilha (CSV, liderança)',
      description: 'O mesmo relatório, em duas colunas (o que, quanto) e as frases, para abrir no Excel.',
      tags: ['ministério'], operationId: 'planilhaRelatorioDoMes', security: seguranca,
      params: Params, querystring: Query, response: { 200: z.string().describe('CSV separado por ponto e vírgula'), 400: Erro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const mes = req.query.mes ?? mesDe(new Date());
    const r = await comContexto(app.banco, ctx, (tx) => gerar(tx, req.params.ministerioId, mes));
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'fora') return res.code(400).send(foraDoPrazo);
    const nome = r.ministerio.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ministerio';
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="relatorio-${nome}-${mes}.csv"`).send(csvDoRelatorioMes(r));
  });
};
