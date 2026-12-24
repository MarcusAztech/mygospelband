import { Erro, InformarNascimento, LinkDoResponsavel, PerguntarAoProfessor, PRAZO_NA_ANTHROPIC, RespostaDoProfessor, SituacaoProfessor } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { buscarAula } from '../conteudo/trilhas.js';
import { acessoAoProfessor, caminhoDoResponsavel, informarNascimento, nascimentoPossivel } from '../servicos/consentimento.js';
import { ProfessorForaDoAr } from '../servicos/professor-ia.js';
import { perguntarAoProfessor, situacaoDoProfessor } from '../servicos/professor.js';

const seguranca = [{ bearer: [] }];
const LIMITES = {
  limite_do_dia: 'Você já fez todas as perguntas de hoje. Amanhã tem mais.',
  limite_do_mes: 'As perguntas deste mês acabaram para todo o app. Elas voltam no dia 1º.',
};
const SEM_ACESSO = {
  falta_idade: 'Antes da primeira pergunta, diga quando você nasceu.',
  falta_responsavel: 'Quem tem menos de 16 anos precisa da autorização de um responsável para usar o professor de IA.',
};

export const rotasProfessor: FastifyPluginAsyncZod<{ urlPublica: string; segredo: string }> = async (app, { urlPublica, segredo }) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/professor', {
    schema: {
      summary: 'Se o professor de IA está ligado, se eu já posso usar e quantas perguntas me restam hoje', tags: ['ensino'],
      operationId: 'verProfessor', security: seguranca, response: { 200: SituacaoProfessor, 401: Erro },
    },
  }, async (req) => situacaoDoProfessor(app.banco, req.usuarioId!, app.professor));

  app.put('/professor/idade', {
    schema: {
      summary: 'Informa quando eu nasci, para usar o professor de IA',
      description: 'Só vale na primeira vez. Com menos de 16 anos, o uso depende da autorização de um responsável. A data não aparece para mais ninguém.',
      tags: ['ensino'], operationId: 'informarNascimento', security: seguranca,
      body: InformarNascimento, response: { 200: SituacaoProfessor, 400: Erro, 401: Erro, 409: Erro },
    },
  }, async (req, res) => {
    if (!nascimentoPossivel(req.body.nascimento)) return res.code(400).send({ erro: 'data_invalida', mensagem: 'Confira a data de nascimento.' });
    if (!await informarNascimento(app.banco, req.usuarioId!, req.body.nascimento)) {
      return res.code(409).send({ erro: 'ja_informado', mensagem: 'A sua data de nascimento já foi informada.' });
    }
    return situacaoDoProfessor(app.banco, req.usuarioId!, app.professor);
  });

  app.get('/professor/link-responsavel', {
    schema: {
      summary: 'Link para o meu responsável autorizar o professor de IA', tags: ['ensino'],
      description: 'Só para quem tem menos de 16 anos. O responsável abre sem conta, autoriza e, pelo mesmo link, retira a autorização.',
      operationId: 'verLinkDoResponsavel', security: seguranca, response: { 200: LinkDoResponsavel, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    if (!(await acessoAoProfessor(app.banco, req.usuarioId!)).menor) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Você não precisa da autorização de um responsável.' });
    return { url: `${urlPublica.replace(/\/$/, '')}${caminhoDoResponsavel(segredo, req.usuarioId!)}` };
  });

  app.post('/professor/perguntas', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      summary: 'Pergunta ao professor de IA',
      description: 'A pergunta, as trocas anteriores e, se vier uma aula, o conteúdo dela com a minha nota e o meu nível vão para a Anthropic (Claude). '
        + 'De quem tem menos de 16 anos vai também essa informação, sem a idade. Nome e e-mail não vão. O servidor guarda só o consumo. A resposta pode ter erro. ' + PRAZO_NA_ANTHROPIC,
      tags: ['ensino'], operationId: 'perguntarAoProfessor', security: seguranca,
      body: PerguntarAoProfessor, response: { 200: RespostaDoProfessor, 400: Erro, 401: Erro, 403: Erro, 404: Erro, 429: Erro, 503: Erro },
    },
  }, async (req, res) => {
    if (!app.professor) return res.code(404).send({ erro: 'professor_desligado', mensagem: 'O professor de IA não está ligado neste servidor.' });
    if (req.body.aulaId && !buscarAula(req.body.aulaId)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    try {
      const r = await perguntarAoProfessor(app.banco, req.usuarioId!, app.professor, req.body, req.headers['accept-language']);
      if (r === 'falta_idade' || r === 'falta_responsavel') return res.code(403).send({ erro: r, mensagem: SEM_ACESSO[r] });
      return typeof r === 'string' ? res.code(429).send({ erro: r, mensagem: LIMITES[r] }) : r;
    } catch (erro) {
      if (!(erro instanceof ProfessorForaDoAr)) throw erro;
      req.log.warn({ codigo: erro.codigo }, 'professor de IA fora do ar');
      return res.code(503).send({ erro: 'professor_fora', mensagem: 'O professor não respondeu agora. Esta pergunta não contou: tente de novo daqui a pouco.' });
    }
  });
};
