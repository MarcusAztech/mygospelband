import { comIdioma } from './idioma/email.js';
import cors from '@fastify/cors';
import arquivos from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import Fastify, { type FastifyError } from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { autenticacao } from './auth/plugin.js';
import { protecoesDoNavegador } from './protecoes.js';
import type { EnviadorEmail } from './auth/email.js';
import type { Banco } from './db/cliente.js';
import type { BuscarComAgente } from './servicos/busca-musicas.js';
import type { Buscar } from './servicos/links.js';
import type { Professor } from './servicos/professor.js';
import { rotasMcp } from './mcp/servidor.js';
import { rotasAuth } from './rotas/auth.js';
import { rotasConta } from './rotas/conta.js';
import { rotasLegal } from './rotas/legal.js';
import { rotasAgenda } from './rotas/agenda.js';
import { rotasAvisos } from './rotas/avisos.js';
import { iniciarAvisos, type OpcoesAvisos } from './servicos/avisos.js';
import { apagarOracoesAntigas } from './servicos/oracao.js';
import { criarPush, type EnviadorPush } from './servicos/push.js';
import { rotasPush } from './rotas/push.js';
import { rodarLembretesDePratica } from './servicos/lembrete-pratica.js';
import { rodarLembretesDoMinisterio } from './servicos/lembretes-ministerio.js';
import { rodarResumoSemanal } from './servicos/resumo-semanal.js';
import { rodarPedidosDeRetorno } from './servicos/retornos.js';
import { rotaAvisoStripe, rotasCobranca } from './rotas/cobranca.js';
import { rodarAvisosDeRenovacao } from './servicos/cobranca.js';
import { rodarRecadosAgendados } from './servicos/recados.js';
import { rodarLembretesDeEnquete } from './servicos/conversa.js';
import { PagamentoForaDoAr, type Cobranca } from './servicos/cobranca-stripe.js';
import { rotasComunidade } from './rotas/comunidade.js';
import { rotasAulasIndicadas } from './rotas/aulas-indicadas.js';
import { rotasEnsino } from './rotas/ensino.js';
import { rotasIgrejas } from './rotas/igrejas.js';
import { rotasLetras } from './rotas/letras.js';
import { rotasMinisterio } from './rotas/ministerio.js';
import { rotasMinisterios } from './rotas/ministerios.js';
import { rotasRecados } from './rotas/recados.js';
import { rotasTarefas } from './rotas/tarefas.js';
import { rotasVagas } from './rotas/vagas.js';
import { rotasConversa } from './rotas/conversa.js';
import { rotasRetornos } from './rotas/retornos.js';
import { rotasDuplicar } from './rotas/duplicar.js';
import { rotasPedidosMinisterio } from './rotas/pedidos-ministerio.js';
import { rotasSugestoesMinisterio } from './rotas/sugestoes-ministerio.js';
import { rotasMetasMinisterio } from './rotas/metas-ministerio.js';
import { rotasEquipamentos } from './rotas/equipamentos.js';
import { rotasComprasMinisterio } from './rotas/compras-ministerio.js';
import { rotasObrigados } from './rotas/obrigados.js';
import { rotasPassosMinisterio } from './rotas/passos-ministerio.js';
import { rotasRelatorioMes } from './rotas/relatorio-mes.js';
import { rotasOracao } from './rotas/oracao.js';
import { rotasRede } from './rotas/rede.js';
import { rotasTrocas } from './rotas/trocas.js';
import { rotasDisponibilidade } from './rotas/disponibilidade.js';
import { rotasEquipes } from './rotas/equipes.js';
import { rotasMusicas } from './rotas/musicas.js';
import { rotasPartituras } from './rotas/partituras.js';
import { rotasResponsavel } from './rotas/responsavel.js';
import { rotasProfessor } from './rotas/professor.js';
import { rotasProntidao } from './rotas/prontidao.js';
import { rotasVoz } from './rotas/voz.js';
import { rotasTelao } from './rotas/telao.js';
import { rotasBandaAoVivo } from './rotas/banda-ao-vivo.js';
import { Bandas } from './servicos/banda-ao-vivo.js';
import { rotasTreino } from './rotas/treino.js';
import { rotasConvidado } from './rotas/convidado.js';
import { rotasRepertorios } from './rotas/repertorios.js';
import { rotasSaude } from './rotas/saude.js';
import { traduzirRespostas } from './idioma/index.js';
import { enderecoDoSite, SITE } from './servicos/site.js';
import { VERSAO, type Responsavel } from './config.js';

export interface OpcoesApp {
  banco: Banco;
  segredoLogin: string;
  enviador: EnviadorEmail;
  origensPermitidas?: string[];
  /** Pedidos de login por IP por minuto (padrão 10). */
  limiteLoginPorMinuto?: number;
  /** Atrás do túnel (ou do Traefik): o IP de quem pede é o que o proxy anotou por último no X-Forwarded-For. */
  confiarNoProxy?: boolean;
  log?: boolean;
  /** Quem busca os dados de um link colado (padrão: fetch). Os testes trocam para não usar a internet. */
  buscarLink?: Buscar;
  /** Quem fala com o MusicBrainz (padrão: fetch). Trocado nos testes pelo mesmo motivo. */
  buscarMusicas?: BuscarComAgente;
  /** Pasta com o app web já exportado (expo export -p web). Servido na mesma origem da API. */
  pastaWeb?: string;
  /** Endereço público do app, usado nos links dos e-mails e da agenda. */
  urlPublica?: string;
  /** Nome e contato de quem responde pelos dados, para as páginas de privacidade e termos. */
  responsavel?: Responsavel;
  /** Conta que entra com código fixo, para a revisão das lojas. */
  contaDeRevisao?: { email: string; codigo: string };
  /** Liga o envio dos avisos da escala (padrão: a cada minuto). */
  avisos?: { intervaloMs?: number };
  /** Notificações no aparelho. Sem `enviador`, usa o Web Push de verdade; `contato` vai para os serviços de push quando o app não tem endereço https. */
  push?: { enviador?: EnviadorPush; contato?: string };
  /** Professor de IA e os limites dele. Sem isto, fica desligado. */
  professor?: Professor;
  /** Cobrança das igrejas pelo Stripe. Sem isto, fica desligada e nada é pago. */
  cobranca?: Cobranca;
}

/**
 * Só o proxy ligado direto na API vale. Com `true`, o Fastify usaria o primeiro IP do X-Forwarded-For,
 * e esse pedaço quem escreve é o próprio visitante.
 */
const UM_PROXY = (_endereco: string, salto: number) => salto === 0;

/** Monta a API sem abrir porta, para os testes chamarem com `app.inject`. */
export async function criarApp(opcoes: OpcoesApp) {
  const app = Fastify({ logger: opcoes.log ?? false, trustProxy: opcoes.confiarNoProxy ? UM_PROXY : false }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  // Dado inválido responde no mesmo formato dos outros erros, que é o que o app mostra e o que as rotas documentam.
  traduzirRespostas(app);
  app.setErrorHandler<FastifyError>((erro, req, res) => {
    if (erro instanceof PagamentoForaDoAr) {
      req.log.warn({ codigo: erro.codigo }, 'Stripe não respondeu');
      return res.code(503).send({ erro: 'pagamento_fora', mensagem: 'A página de pagamento não respondeu agora. Tente de novo daqui a pouco.' });
    }
    if (!erro.validation) {
      const codigo = erro.statusCode ?? 500;
      // Erro de dentro (banco, código, serviço de fora) fica só no log: a mensagem dele pode ter SQL e dados.
      if (codigo >= 500) {
        req.log.error({ err: erro }, 'erro interno');
        return res.code(codigo).send({ erro: 'erro_interno', mensagem: 'Algo deu errado aqui do nosso lado. Tente de novo daqui a pouco.' });
      }
      // O limite de pedidos lança um objeto comum, sem ser Error: o código precisa ser dito aqui.
      return erro instanceof Error ? res.send(erro) : res.code(codigo).send(erro);
    }
    const campos = [...new Set(erro.validation.map((v) => v.instancePath.split('/')[1]).filter(Boolean))];
    return res.code(400).send({
      erro: 'dados_invalidos',
      mensagem: campos.length ? `Confira o que foi preenchido: ${campos.join(', ')}.` : 'Confira o que foi preenchido.',
    });
  });

  await app.register(protecoesDoNavegador, { pastaWeb: opcoes.pastaWeb });
  await app.register(cors, {
    origin: opcoes.origensPermitidas ?? false,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => ({
      statusCode: 429,
      erro: 'muitos_pedidos',
      mensagem: 'Muitos pedidos seguidos. Espere um minuto e tente de novo.',
    }),
  });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'MyGospelBand API',
        version: VERSAO,
        description: 'Toda funcionalidade nasce com API (OpenAPI) e ferramenta MCP.',
      },
      components: {
        securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      },
    },
    transform: jsonSchemaTransform,
  });

  app.decorate('banco', opcoes.banco);
  // Todo e-mail sai no idioma de quem recebe.
  const enviador = comIdioma(opcoes.banco, opcoes.enviador);
  app.addHook('onSend', async (_req, _res, corpo) => { await enviador.despachados(); return corpo; });
  app.decorate('professor', opcoes.professor ?? null);
  app.decorate('cobranca', opcoes.cobranca ?? null);
  app.decorate('bandas', new Bandas());
  await app.register(autenticacao);
  await app.register(rotasSaude);
  await app.register(rotasAuth, { prefix: '/v1', segredoLogin: opcoes.segredoLogin,
    enviador,
    limitePorMinuto: opcoes.limiteLoginPorMinuto ?? 10,
    contaDeRevisao: opcoes.contaDeRevisao,
  });
  await app.register(rotasConta, { prefix: '/v1' });
  await app.register(rotasLegal, { responsavel: opcoes.responsavel ?? { nome: null, email: null } });
  await app.register(rotasMusicas, { prefix: '/v1', buscarLink: opcoes.buscarLink, buscarMusicas: opcoes.buscarMusicas });
  await app.register(rotasComunidade, { prefix: '/v1' });

  await app.register(rotasEnsino, { prefix: '/v1' });
  await app.register(rotasProntidao, { prefix: '/v1' });
  await app.register(rotasVoz, { prefix: '/v1' });
  const urlPublica = opcoes.urlPublica ?? 'https://mygospelband.aztech.dev.br';
  const push = criarPush(opcoes.banco, {
    enviador: opcoes.push?.enviador,
    assunto: urlPublica.startsWith('https://') ? urlPublica : `mailto:${opcoes.push?.contato ?? 'avisos@localhost'}`,
    log: (msg, erro) => app.log.warn({ err: erro }, msg),
  });
  await app.register(rotasIgrejas, { prefix: '/v1', push });
  await app.register(rotasMinisterios, { prefix: '/v1', push });
  await app.register(rotasCobranca, { prefix: '/v1', urlPublica });
  await app.register(rotaAvisoStripe, { prefix: '/v1' });
  await app.register(rotasPartituras, { prefix: '/v1' });
  await app.register(rotasTelao, { prefix: '/v1' });
  await app.register(rotasBandaAoVivo, { prefix: '/v1', bandas: app.bandas });
  await app.register(rotasLetras, { prefix: '/v1', enviador, urlPublica });
  await app.register(rotasTreino, { prefix: '/v1', push });
  await app.register(rotasRepertorios, { prefix: '/v1', enviador, urlPublica, segredo: opcoes.segredoLogin, push });
  await app.register(rotasProfessor, { prefix: '/v1', urlPublica, segredo: opcoes.segredoLogin });
  await app.register(rotasResponsavel, { prefix: '/v1', segredo: opcoes.segredoLogin });
  await app.register(rotasConvidado, { prefix: '/v1', urlPublica, segredo: opcoes.segredoLogin });
  await app.register(rotasMinisterio, { prefix: '/v1', enviador, urlPublica, segredo: opcoes.segredoLogin, push });
  await app.register(rotasTarefas, { prefix: '/v1', push });
  await app.register(rotasAulasIndicadas, { prefix: '/v1', push });
  await app.register(rotasConversa, { prefix: '/v1', push });
  await app.register(rotasRetornos, { prefix: '/v1' });
  await app.register(rotasDuplicar, { prefix: '/v1' });
  await app.register(rotasPedidosMinisterio, { prefix: '/v1', push });
  await app.register(rotasSugestoesMinisterio, { prefix: '/v1', push });
  await app.register(rotasMetasMinisterio, { prefix: '/v1', push });
  await app.register(rotasEquipamentos, { prefix: '/v1', push });
  await app.register(rotasComprasMinisterio, { prefix: '/v1', push });
  await app.register(rotasObrigados, { prefix: '/v1', push });
  await app.register(rotasPassosMinisterio, { prefix: '/v1', push });
  await app.register(rotasRelatorioMes, { prefix: '/v1' });
  await app.register(rotasOracao, { prefix: '/v1' });
  await app.register(rotasRede, { prefix: '/v1', push, urlPublica, segredo: opcoes.segredoLogin });
  await app.register(rotasVagas, { prefix: '/v1', push, enviador, urlPublica, segredo: opcoes.segredoLogin });
  await app.register(rotasRecados, { prefix: '/v1', enviador, urlPublica, segredo: opcoes.segredoLogin, push });
  await app.register(rotasTrocas, { prefix: '/v1', enviador, urlPublica, segredo: opcoes.segredoLogin, push });
  await app.register(rotasEquipes, { prefix: '/v1' });
  await app.register(rotasDisponibilidade, { prefix: '/v1', enviador, urlPublica, segredo: opcoes.segredoLogin, push });
  await app.register(rotasPush, { prefix: '/v1', push });
  await app.register(rotasAvisos, { prefix: '/v1', segredo: opcoes.segredoLogin });
  await app.register(rotasAgenda, { prefix: '/v1', segredo: opcoes.segredoLogin, urlPublica });
  const cobranca = opcoes.cobranca;
  if (opcoes.avisos) {
    const parar = iniciarAvisos(opcoes.banco, {
      enviador, segredo: opcoes.segredoLogin, urlPublica, push,
      log: (msg, erro) => app.log.warn({ err: erro }, msg),
    }, opcoes.avisos.intervaloMs, [(b) => apagarOracoesAntigas(b), (b, o) => rodarResumoSemanal(b, o), (b, o) => rodarLembretesDePratica(b, o), (b, o) => rodarPedidosDeRetorno(b, o), (b, o) => rodarRecadosAgendados(b, o), (b, o) => rodarLembretesDeEnquete(b, o), (b, o) => rodarLembretesDoMinisterio(b, o),
      ...(cobranca ? [(b: Banco, o: OpcoesAvisos) => rodarAvisosDeRenovacao(b, o, cobranca.teste)] : [])]);
    app.addHook('onClose', async () => parar());
  }
  await app.register(rotasMcp);

  if (opcoes.pastaWeb) {
    const pastaWeb = opcoes.pastaWeb;
    await app.register(arquivos, { root: pastaWeb, wildcard: false, index: ['index.html'] });
    // Rotas do app (ex.: /perfil, /culto/123) caem no index.html; o resto continua 404 em JSON.
    app.get(SITE, { schema: { hide: true } }, async (_req, res) => res.redirect(`${SITE}/`, 301));
    app.setNotFoundHandler((req, res) => {
      const doSite = req.method === 'GET' ? enderecoDoSite(pastaWeb, req.url) : null;
      if (doSite?.pasta) return res.redirect(doSite.pasta, 301);
      if (doSite) return res.code(404).type('text/html').sendFile(doSite.arquivo);
      const daApi = /^\/(v1|mcp|saude)(\/|$)/.test(req.url);
      if (req.method === 'GET' && !daApi) return res.type('text/html').sendFile('index.html');
      return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Rota não encontrada.' });
    });
  }

  app.get('/v1/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  return app;
}

declare module 'fastify' {
  interface FastifyInstance {
    banco: Banco;
    professor: Professor | null;
    cobranca: Cobranca | null;
    bandas: Bandas;
  }
}
