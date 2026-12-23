import { Erro, ExcluirConta, MeusDados, PreviaExclusao } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Banco } from '../db/cliente.js';
import { assinaturasPessoais, usuarios } from '../db/esquema/index.js';
import { encerrarAssinaturaDaIgreja, encerrarAssinaturaPessoal } from '../servicos/cobranca.js';
import { meusDados } from '../servicos/meus-dados.js';

const seguranca = [{ bearer: [] }];

async function verPrevia(banco: Banco, usuarioId: string): Promise<PreviaExclusao> {
  const { rows, propria } = await comContexto(banco, { usuarioId }, async (tx) => ({
    rows: (await tx.execute<{ id: string; nome: string; sozinho: boolean }>(sql`select igreja_id as id, nome, sozinho from mgb_exclusao_previa()`)).rows,
    propria: (await tx.select({ situacao: assinaturasPessoais.situacao }).from(assinaturasPessoais).where(eq(assinaturasPessoais.usuarioId, usuarioId)))[0]?.situacao,
  }));
  const lista = (sozinho: boolean) => rows.filter((i) => i.sozinho === sozinho).map(({ id, nome }) => ({ id, nome }));
  return { igrejasApagadas: lista(true), igrejasSemLider: lista(false), ...(propria && propria !== 'encerrada' ? { assinaturaPropria: true as const } : {}) };
}

export const rotasConta: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/eu/exclusao', {
    schema: {
      summary: 'O que acontece se eu excluir a minha conta',
      tags: ['login'], operationId: 'verExclusao', security: seguranca,
      response: { 200: PreviaExclusao, 401: Erro },
    },
  }, async (req) => verPrevia(app.banco, req.usuarioId!));

  app.get('/eu/dados', {
    schema: {
      summary: 'Baixa todos os meus dados (LGPD), num arquivo JSON',
      description: 'O que a pessoa cadastrou ou fez no app: conta, prática, rede de músicos e, por igreja, escalas, mensagens, recados, pedidos de oração e o resto. Não traz dados de outras pessoas, anotações da liderança, sessões nem chaves.',
      tags: ['login'], operationId: 'baixarMeusDados', security: seguranca,
      response: { 200: MeusDados, 401: Erro },
    },
  }, async (req, res) => {
    const dados = await meusDados(app.banco, req.usuarioId!);
    res.header('content-disposition', `attachment; filename="meus-dados-mygospelband-${dados.geradoEm.slice(0, 10)}.json"`);
    res.header('cache-control', 'no-store');
    return dados;
  });

  app.delete('/eu', {
    schema: {
      summary: 'Exclui a minha conta, na hora e sem volta',
      description: 'Apaga o cadastro, o progresso, as escalas e as sessões. A igreja em que só a pessoa participa sai junto, com a assinatura cancelada na hora, e o plano Individual também é cancelado; numa igreja com mais gente, é preciso haver outra pessoa na liderança.',
      tags: ['login'], operationId: 'excluirConta', security: seguranca,
      body: ExcluirConta,
      response: { 204: z.null(), 400: Erro, 401: Erro, 409: Erro, 503: Erro },
    },
  }, async (req, res) => {
    const usuarioId = req.usuarioId!;
    const semLider = { erro: 'sem_lideranca', mensagem: 'Uma igreja ficaria sem liderança. Passe a liderança para outra pessoa antes.' };
    const [eu] = await comContexto(app.banco, { usuarioId }, (tx) =>
      tx.select({ email: usuarios.email }).from(usuarios).where(eq(usuarios.id, usuarioId)));
    if (eu?.email.toLowerCase() !== req.body.email.toLowerCase()) {
      return res.code(400).send({ erro: 'email_diferente', mensagem: 'O e-mail digitado não é o desta conta.' });
    }
    const previa = await verPrevia(app.banco, usuarioId);
    if (previa.igrejasSemLider.length > 0) return res.code(409).send(semLider);
    // Antes de apagar: sem a igreja no banco, ninguém mais conseguiria cancelar. Se o Stripe falhar, nada é apagado.
    for (const i of previa.igrejasApagadas) await encerrarAssinaturaDaIgreja(app.banco, app.cobranca, i.id);
    await encerrarAssinaturaPessoal(app.banco, app.cobranca, usuarioId);
    // A função confere a liderança de novo, com as igrejas travadas.
    const { rows } = await comContexto(app.banco, { usuarioId }, (tx) => tx.execute<{ ok: boolean }>(sql`select mgb_excluir_conta() as ok`));
    return rows[0]!.ok ? res.code(204).send(null) : res.code(409).send(semLider);
  });
};
