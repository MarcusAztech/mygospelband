import { idiomaDoNavegador } from '../servicos/pagina.js';
import { Entrar, Erro, Eu, PedirCodigo, Sessao } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { EnviadorEmail } from '../auth/email.js';
import { gerarCodigo, gerarToken, hashCodigo, hashToken } from '../auth/seguranca.js';
import { comContexto } from '../db/cliente.js';
import { usuarios } from '../db/esquema/index.js';
import { buscarEu, guardarIdioma } from '../servicos/consultas.js';

export interface OpcoesAuth {
  segredoLogin: string;
  enviador: EnviadorEmail;
  limitePorMinuto: number;
  contaDeRevisao?: { email: string; codigo: string };
}

export const rotasAuth: FastifyPluginAsyncZod<OpcoesAuth> = async (app, { segredoLogin, enviador, limitePorMinuto, contaDeRevisao }) => {
  // Limite por IP nas rotas de login, além do limite por e-mail que o banco aplica.
  const limite = { rateLimit: { max: limitePorMinuto, timeWindow: '1 minute' } };

  app.post('/auth/codigo', {
    config: limite,
    schema: {
      summary: 'Manda um código de 6 números para o e-mail',
      description: 'Responde do mesmo jeito exista ou não a conta, para não revelar quem está cadastrado.',
      tags: ['login'],
      operationId: 'pedirCodigo',
      body: PedirCodigo,
      response: { 202: z.object({ enviado: z.literal(true) }), 429: Erro },
    },
  }, async (req, res) => {
    const email = req.body.email.toLowerCase();
    // Quem revisa o app nas lojas não tem acesso à caixa de e-mail: o código dessa conta é fixo. Os limites valem igual.
    const deRevisao = contaDeRevisao?.email === email;
    const codigo = deRevisao ? contaDeRevisao.codigo : gerarCodigo();
    const r = await app.banco.execute<{ ok: boolean }>(
      sql`select mgb_login_criar_codigo(${email}, ${hashCodigo(segredoLogin, email, codigo)}) as ok`);
    if (!r.rows[0]?.ok) {
      return res.code(429).send({ erro: 'muitos_codigos', mensagem: 'Muitos códigos pedidos. Tente de novo daqui a pouco.' });
    }
    if (!deRevisao) await enviador.enviarCodigo(email, codigo, idiomaDoNavegador(req.headers['accept-language']));
    return res.code(202).send({ enviado: true });
  });

  app.post('/auth/entrar', {
    config: limite,
    schema: {
      summary: 'Confere o código e abre uma sessão',
      description: 'Na primeira vez cria a conta. O código vale 10 minutos e morre após 5 tentativas erradas.',
      tags: ['login'],
      operationId: 'entrar',
      body: Entrar,
      response: { 200: Sessao, 401: Erro, 429: Erro },
    },
  }, async (req, res) => {
    const email = req.body.email.toLowerCase();
    const token = gerarToken();
    const r = await app.banco.execute<{ usuario_id: string; conta_nova: boolean }>(sql`
      select usuario_id, conta_nova from mgb_login_confirmar(
        ${email}, ${hashCodigo(segredoLogin, email, req.body.codigo)}, ${hashToken(token)}, ${req.body.aparelho ?? null})`);
    const linha = r.rows[0];
    if (!linha) {
      return res.code(401).send({ erro: 'codigo_invalido', mensagem: 'Código errado ou vencido. Peça um novo.' });
    }
    const [usuario] = await comContexto(app.banco, { usuarioId: linha.usuario_id }, (tx) =>
      tx.select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
        .from(usuarios).where(eq(usuarios.id, linha.usuario_id)));
    return { token, contaNova: linha.conta_nova, usuario: usuario! };
  });

  app.post('/auth/sair', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Encerra a sessão atual',
      tags: ['login'],
      operationId: 'sair',
      security: [{ bearer: [] }],
      response: { 204: z.null(), 401: Erro },
    },
  }, async (req, res) => {
    await app.banco.execute(sql`select mgb_sessao_encerrar(${req.tokenHash})`);
    return res.code(204).send(null);
  });

  app.get('/eu', {
    onRequest: app.exigirLogin,
    schema: {
      summary: 'Quem está logado e de quais igrejas participa',
      tags: ['login'],
      operationId: 'eu',
      security: [{ bearer: [] }],
      response: { 200: Eu, 401: Erro },
    },
  }, async (req) => {
    await guardarIdioma(app.banco, req.usuarioId!, req.headers['accept-language']);
    return buscarEu(app.banco, req.usuarioId!);
  });
};
