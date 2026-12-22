import { Erro, PerguntarAoProfessor, RespostaDoProfessor, SituacaoProfessor } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { buscarAula } from '../conteudo/trilhas.js';
import { ProfessorForaDoAr } from '../servicos/professor-ia.js';
import { perguntarAoProfessor, situacaoDoProfessor } from '../servicos/professor.js';

const seguranca = [{ bearer: [] }];
const LIMITES = {
  limite_do_dia: 'Você já fez todas as perguntas de hoje. Amanhã tem mais.',
  limite_do_mes: 'As perguntas deste mês acabaram para todo o app. Elas voltam no dia 1º.',
};

export const rotasProfessor: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/professor', {
    schema: {
      summary: 'Se o professor de IA está ligado e quantas perguntas me restam hoje', tags: ['ensino'],
      operationId: 'verProfessor', security: seguranca, response: { 200: SituacaoProfessor, 401: Erro },
    },
  }, async (req) => situacaoDoProfessor(app.banco, req.usuarioId!, app.professor));

  app.post('/professor/perguntas', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      summary: 'Pergunta ao professor de IA',
      description: 'A pergunta, as trocas anteriores e, se vier uma aula, o conteúdo dela com a minha nota e o meu nível vão para a Anthropic (Claude). '
        + 'Nome e e-mail não vão. O servidor guarda só o consumo. A resposta pode ter erro.',
      tags: ['ensino'], operationId: 'perguntarAoProfessor', security: seguranca,
      body: PerguntarAoProfessor, response: { 200: RespostaDoProfessor, 400: Erro, 401: Erro, 404: Erro, 429: Erro, 503: Erro },
    },
  }, async (req, res) => {
    if (!app.professor) return res.code(404).send({ erro: 'professor_desligado', mensagem: 'O professor de IA não está ligado neste servidor.' });
    if (req.body.aulaId && !buscarAula(req.body.aulaId)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    try {
      const r = await perguntarAoProfessor(app.banco, req.usuarioId!, app.professor, req.body);
      return typeof r === 'string' ? res.code(429).send({ erro: r, mensagem: LIMITES[r] }) : r;
    } catch (erro) {
      if (!(erro instanceof ProfessorForaDoAr)) throw erro;
      req.log.warn({ codigo: erro.codigo }, 'professor de IA fora do ar');
      return res.code(503).send({ erro: 'professor_fora', mensagem: 'O professor não respondeu agora. Esta pergunta não contou: tente de novo daqui a pouco.' });
    }
  });
};
