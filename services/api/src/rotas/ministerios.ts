import {
  DefinirAniversario, ListaAniversariantes, ListaMarcosMinisterio, ListaChoques, ListaConvidados, MeuJunto, MeuLimite, MeuMinimo, MeuMes, mesDe,
  DefinirAvatar, MeusInstrumentos, MudarNome, DefinirInstrumentosIgreja, DefinirMembrosMinisterio, Erro, ListaInstrumentosIgreja,
  AoApagarMinisterio, corpoDeBoasVindas, MoverDeMinisterio, MovidoDeMinisterio, DuplicarMinisterio, Instrumento, ListaMinisterios, Ministerio, SalvarMinisterio, CriarEscalaFixa, EscalaFixa, ListaEscalasFixas, MeusLugaresFixos, LugaresFixosFora,
} from '@mgb/contratos';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import {
  escalasFixas, igrejaInstrumentos, membros, ministerioMembros, ministerios, usuarios,
} from '../db/esquema/index.js';
import { meuMes } from '../servicos/limite.js';
import { escalasFixasDoMinisterio, fixosForaDoMinisterio, meusLugaresFixos } from '../servicos/escala-fixa.js';
import type { Push } from '../servicos/push.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarMinisterios } from '../servicos/ministerios.js';
import { listarAniversariantes } from '../servicos/aniversarios.js';
import { listarMarcos } from '../servicos/marcos.js';
import { listarChoques } from '../servicos/choques.js';
import { listarConvidados } from '../servicos/convidados.js';
import { aoApagarMinisterio } from '../servicos/ao-apagar.js';
import { guardarMinisterioNaLixeira } from '../servicos/lixeira.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMinisterio = ParamIgreja.extend({ ministerioId: z.uuid() });
/** Campos do corpo que vão para a tabela (só os que vieram). */
function camposMinisterio(b: SalvarMinisterio) {
  const c: Partial<typeof ministerios.$inferInsert> = { nome: b.nome };
  for (const k of ['descricao', 'local', 'encontros', 'tipoBanda', 'nivel', 'cor', 'liderId', 'vagas', 'tarefas', 'boasVindas', 'links'] as const) {
    if (b[k] !== undefined) (c as Record<string, unknown>)[k] = b[k];
  }
  return c;
}

/** Quem lidera o ministério precisa ser desta igreja (nulo tira o líder). */
async function liderValido(tx: Transacao, igrejaId: string, liderId: string | null | undefined): Promise<boolean> {
  if (!liderId) return true;
  const [m] = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, liderId)));
  return m !== undefined;
}
const liderInvalido = { erro: 'lider_invalido', mensagem: 'Quem lidera o ministério precisa ser desta igreja.' };

/** Ministérios, seus membros, instrumentos da igreja e o avatar de cada um. */
export const rotasMinisterios: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  // ---------- Ministérios ----------

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/escalas-fixas', {
    schema: {
      summary: 'Escala fixa do ministério: quem tem lugar certo em que dias',
      description: 'Ex.: "Ana no teclado todo 1º domingo do mês". A sugestão da escala e o "Montar o mês" põem essas pessoas primeiro, se estiverem livres.',
      tags: ['ministério'], operationId: 'listarEscalasFixas', security: seguranca,
      params: ParamMinisterio,
      response: { 200: ListaEscalasFixas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => escalasFixasDoMinisterio(tx, req.params.ministerioId));
    return { itens };
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/lugares-fixos-fora', {
    schema: {
      summary: 'Encontros que vêm aí em que alguém com lugar fixo ainda não está na escala',
      description: 'Próximos 60 dias. Diz se a pessoa marcou que não pode (nao_pode) ou só não foi escalada (outro).',
      tags: ['ministério'], operationId: 'lugaresFixosFora', security: seguranca,
      params: ParamMinisterio,
      response: { 200: LugaresFixosFora, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => fixosForaDoMinisterio(tx, req.params.ministerioId));
    return { itens };
  });

  app.get('/igrejas/:igrejaId/eu/mes', {
    schema: {
      summary: 'Meu mês: em quantos encontros estou e o que pedi (até / pelo menos N vezes)',
      description: 'Conta os encontros do mês (Brasília) em que a pessoa está, sem recusa e sem rascunho. Sem mes, o mês atual.',
      tags: ['ministério'], operationId: 'meuMes', security: seguranca,
      params: ParamIgreja, querystring: z.object({ mes: z.string().regex(/^\d{4}-\d{2}$/).optional() }),
      response: { 200: MeuMes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => meuMes(tx, ctx.igrejaId, ctx.usuarioId, req.query.mes ?? mesDe(new Date())));
  });

  app.get('/igrejas/:igrejaId/eu/lugares-fixos', {
    schema: {
      summary: 'Meus lugares fixos na escala, em todos os ministérios',
      tags: ['ministério'], operationId: 'meusLugaresFixos', security: seguranca,
      params: ParamIgreja,
      response: { 200: MeusLugaresFixos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => meusLugaresFixos(tx, ctx.igrejaId, ctx.usuarioId));
    return { itens };
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/escalas-fixas', {
    schema: {
      summary: 'Dá um lugar fixo a alguém do ministério (liderança)',
      description: 'A pessoa precisa participar do ministério. A mesma regra repetida dá 409.',
      tags: ['ministério'], operationId: 'criarEscalaFixa', security: seguranca,
      params: ParamMinisterio, body: CriarEscalaFixa,
      response: { 201: EscalaFixa, 401: Erro, 403: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [participa] = await tx.select({ id: ministerioMembros.id }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, req.params.ministerioId), eq(ministerioMembros.membroId, req.body.membroId)));
      if (!participa) return 'fora' as const;
      const [nova] = await tx.insert(escalasFixas).values({ igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, ...req.body })
        .onConflictDoNothing().returning({ id: escalasFixas.id });
      if (!nova) return 'repetida' as const;
      await auditar(tx, ctx, 'criar', 'escalas_fixas', nova.id, { membroId: req.body.membroId, instrumento: req.body.instrumento, recorrencia: req.body.recorrencia });
      const [quem] = await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, req.body.membroId));
      const [min] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      const fixa = (await escalasFixasDoMinisterio(tx, req.params.ministerioId)).find((f) => f.id === nova.id)!;
      return { ...fixa, avisar: quem && quem.usuarioId !== ctx.usuarioId ? quem.usuarioId : null, ministerio: min?.nome ?? 'ministério' };
    });
    if (r === 'fora') return res.code(422).send({ erro: 'pessoa_invalida', mensagem: 'Só dá para fixar quem participa deste ministério.' });
    if (r === 'repetida') return res.code(409).send({ erro: 'ja_existe', mensagem: 'Essa pessoa já tem esse lugar fixo.' });
    const { avisar, ministerio, ...fixa } = r;
    // A pessoa fica sabendo do lugar fixo que a liderança deu (menos quem fixou a si mesmo).
    if (avisar && opcoes.push) {
      const funcao = { teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro' }[fixa.instrumento];
      void opcoes.push.avisar([avisar], {
        titulo: 'Você tem lugar fixo na escala',
        corpo: `${funcao} · ${ministerio}: ${fixa.descricao.charAt(0).toLowerCase()}${fixa.descricao.slice(1)}. Nesses dias a escala te põe primeiro, se você estiver livre.`,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}`, etiqueta: `fixa-${fixa.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push da escala fixa não saiu'));
    }
    return res.code(201).send(fixa);
  });

  app.delete('/igrejas/:igrejaId/escalas-fixas/:escalaFixaId', {
    schema: {
      summary: 'Tira um lugar fixo (liderança)',
      tags: ['ministério'], operationId: 'apagarEscalaFixa', security: seguranca,
      params: ParamIgreja.extend({ escalaFixaId: z.uuid() }),
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const r = await tx.delete(escalasFixas).where(eq(escalasFixas.id, req.params.escalaFixaId)).returning({ id: escalasFixas.id });
      if (r.length) await auditar(tx, ctx, 'apagar', 'escalas_fixas', req.params.escalaFixaId);
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Lugar fixo não encontrado.' });
    return res.code(204).send(null);
  });

  app.get('/igrejas/:igrejaId/ministerios', {
    schema: {
      summary: 'Ministérios da igreja com quem participa e o próximo culto',
      tags: ['ministério'], operationId: 'listarMinisterios', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaMinisterios, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarMinisterios(tx)) };
  });

  app.post('/igrejas/:igrejaId/ministerios', {
    schema: {
      summary: 'Cria um ministério (liderança)',
      tags: ['ministério'], operationId: 'criarMinisterio', security: seguranca,
      params: ParamIgreja, body: SalvarMinisterio,
      response: { 201: Ministerio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const m = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await liderValido(tx, ctx.igrejaId, req.body.liderId))) return null;
      const [linha] = await tx.insert(ministerios)
        .values({ ...camposMinisterio(req.body), nome: req.body.nome, igrejaId: ctx.igrejaId }).returning();
      await auditar(tx, ctx, 'criar', 'ministerios', linha!.id, req.body);
      return (await listarMinisterios(tx, linha!.id))[0]!;
    });
    if (!m) return res.code(422).send(liderInvalido);
    return res.code(201).send(m);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/duplicar', {
    schema: {
      summary: 'Cria um ministério parecido com outro (liderança)',
      description: 'Copia local, encontros, formação, nível, cor, vagas, tarefas padrão, boas-vindas e links. Com comPessoas, leva quem participa e os instrumentos. '
        + 'Lugares fixos, conversa e encontros já marcados não vão.',
      tags: ['ministério'], operationId: 'duplicarMinisterio', security: seguranca,
      params: ParamMinisterio, body: DuplicarMinisterio,
      response: { 201: Ministerio, 401: Erro, 403: Erro, 404: Erro, 409: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [base] = await tx.select().from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!base) return 'nao_achou' as const;
      const [mesmoNome] = await tx.select({ id: ministerios.id }).from(ministerios)
        .where(and(eq(ministerios.igrejaId, ctx.igrejaId), sql`lower(${ministerios.nome}) = lower(${req.body.nome})`));
      if (mesmoNome) return 'nome_repetido' as const;
      // A mensagem fixada é da conversa do original: não vai junto.
      const { id: _id, criadoEm: _c, alteradoEm: _a, nome: _n, mensagemFixadaId: _f, ...campos } = base;
      const [linha] = await tx.insert(ministerios).values({ ...campos, nome: req.body.nome }).returning({ id: ministerios.id });
      let pessoas = 0;
      if (req.body.comPessoas) {
        const quem = await tx.select({ membroId: ministerioMembros.membroId, instrumentos: ministerioMembros.instrumentos })
          .from(ministerioMembros).where(eq(ministerioMembros.ministerioId, base.id));
        if (quem.length) await tx.insert(ministerioMembros).values(quem.map((q) => ({ ...q, igrejaId: ctx.igrejaId, ministerioId: linha!.id })));
        pessoas = quem.length;
      }
      await auditar(tx, ctx, 'duplicar', 'ministerios', linha!.id, { de: base.nome, ministerio: req.body.nome, pessoas });
      return (await listarMinisterios(tx, linha!.id))[0]!;
    });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    if (r === 'nome_repetido') return res.code(409).send({ erro: 'nome_repetido', mensagem: 'Já existe um ministério com esse nome.' });
    return res.code(201).send(r);
  });

  app.put('/igrejas/:igrejaId/ministerios/:ministerioId', {
    schema: {
      summary: 'Altera o cadastro do ministério (liderança)',
      description: 'Campos que não vierem ficam como estão.',
      tags: ['ministério'], operationId: 'alterarMinisterio', security: seguranca,
      params: ParamMinisterio, body: SalvarMinisterio,
      response: { 200: Ministerio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const m = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await liderValido(tx, ctx.igrejaId, req.body.liderId))) return 'lider_invalido' as const;
      const r = await tx.update(ministerios).set(camposMinisterio(req.body))
        .where(eq(ministerios.id, req.params.ministerioId)).returning({ id: ministerios.id });
      if (!r.length) return null;
      await auditar(tx, ctx, 'alterar', 'ministerios', req.params.ministerioId, req.body);
      return (await listarMinisterios(tx, req.params.ministerioId))[0]!;
    });
    if (m === 'lider_invalido') return res.code(422).send(liderInvalido);
    if (!m) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return m;
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/ao-apagar', {
    schema: {
      summary: 'O que some e o que fica se o ministério for apagado (liderança)',
      description: 'Para mostrar antes de confirmar: somem quem participa, a conversa, os lugares fixos e os pedidos para entrar; '
        + 'encontros marcados e equipes fixas ficam, sem ministério.',
      tags: ['ministério'], operationId: 'verAoApagarMinisterio', security: seguranca,
      params: ParamMinisterio,
      response: { 200: AoApagarMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => aoApagarMinisterio(tx, req.params.ministerioId));
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return r;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId', {
    schema: {
      summary: 'Apaga o ministério (liderança)',
      description: 'Os cultos dele continuam, sem ministério. Veja antes o que some em GET .../ao-apagar. '
        + 'Fica 30 dias na lixeira: POST /igrejas/:id/lixeira/ministerios/:ministerioId/restaurar devolve tudo.',
      tags: ['ministério'], operationId: 'apagarMinisterio', security: seguranca,
      params: ParamMinisterio,
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const nome = await guardarMinisterioNaLixeira(tx, ctx.igrejaId, ctx.usuarioId, req.params.ministerioId);
      if (nome === null) return false;
      const r = await tx.delete(ministerios).where(eq(ministerios.id, req.params.ministerioId)).returning({ id: ministerios.id });
      if (r.length) await auditar(tx, ctx, 'apagar', 'ministerios', req.params.ministerioId, { ministerio: nome });
      return r.length > 0;
    });
    if (!ok) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return res.code(204).send(null);
  });

  app.put('/igrejas/:igrejaId/ministerios/:ministerioId/membros', {
    schema: {
      summary: 'Define quem participa do ministério e com quais instrumentos (liderança)',
      description: 'Substitui a lista inteira. Uma pessoa pode estar em vários ministérios.',
      tags: ['ministério'], operationId: 'definirMembrosMinisterio', security: seguranca,
      params: ParamMinisterio, body: DefinirMembrosMinisterio,
      response: { 200: Ministerio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const resultado = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ id: ministerios.id }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      if (!m) return 'ministerio' as const;
      const ids = [...new Set(req.body.membros.map((x) => x.membroId))];
      // O RLS só devolve membros desta igreja.
      const achados = ids.length === 0 ? [] : await tx.select({ id: membros.id }).from(membros).where(inArray(membros.id, ids));
      if (achados.length !== ids.length) return 'membro' as const;
      const antes = new Set((await tx.select({ id: ministerioMembros.membroId }).from(ministerioMembros)
        .where(eq(ministerioMembros.ministerioId, m.id))).map((x) => x.id));
      const unicos = new Map(req.body.membros.map((x) => [x.membroId, [...new Set(x.instrumentos)]]));
      // Quem continua mantém a linha (desde quando está no ministério e se desligou o aviso da conversa); só sai quem saiu.
      const sairam = [...antes].filter((id) => !unicos.has(id));
      if (sairam.length) await tx.delete(ministerioMembros).where(and(eq(ministerioMembros.ministerioId, m.id), inArray(ministerioMembros.membroId, sairam)));
      if (unicos.size) {
        await tx.insert(ministerioMembros).values([...unicos].map(([membroId, instrumentos]) => ({
          igrejaId: ctx.igrejaId, ministerioId: m.id, membroId, instrumentos,
        }))).onConflictDoUpdate({
          target: [ministerioMembros.ministerioId, ministerioMembros.membroId],
          set: { instrumentos: sql`excluded.instrumentos` },
        });
      }
      await auditar(tx, ctx, 'definir_membros', 'ministerios', m.id, req.body);
      // Quem acabou de entrar recebe aviso no celular (menos quem fez a mudança).
      const novos = [...unicos.keys()].filter((id) => !antes.has(id));
      const avisar = novos.length === 0 ? [] : (await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(inArray(membros.id, novos)))
        .map((x) => x.usuarioId).filter((u): u is string => !!u && u !== ctx.usuarioId);
      return { ministerio: (await listarMinisterios(tx, m.id))[0]!, avisar };
    });
    if (resultado === 'ministerio') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    if (resultado === 'membro') return res.code(422).send({ erro: 'membro_invalido', mensagem: 'Alguém da lista não é membro desta igreja.' });
    if (resultado.avisar.length && opcoes.push) {
      const mi = resultado.ministerio;
      void opcoes.push.avisar(resultado.avisar, {
        titulo: `Você agora faz parte do ${mi.nome}`,
        escrito: !!mi.boasVindas?.trim(),
        corpo: corpoDeBoasVindas(mi.boasVindas, 'A liderança pôs você no ministério. Toque para ver quem toca e os próximos encontros.'),
        url: `/ministerio/${mi.id}?igrejaId=${req.params.igrejaId}`, etiqueta: `entrou-${mi.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de quem entrou no ministério não saiu'));
    }
    return resultado.ministerio;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/membros/:membroId/instrumentos', {
    schema: {
      summary: 'Acrescenta um instrumento a uma pessoa no ministério (liderança)',
      description: 'Para quando quem estava aprendendo fica pronto, ou alguém de outro ministério passa a cobrir uma função. '
        + 'Se a pessoa ainda não está no ministério, entra com esse instrumento. Não mexe nos outros instrumentos nem nas outras pessoas.',
      tags: ['ministério'], operationId: 'acrescentarInstrumentoNoMinisterio', security: seguranca,
      params: ParamMinisterio.extend({ membroId: z.uuid() }), body: z.object({ instrumento: Instrumento }),
      response: { 200: Ministerio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ id: ministerios.id }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
      // O RLS só devolve membros desta igreja.
      const [p] = await tx.select({ id: membros.id }).from(membros).where(eq(membros.id, req.params.membroId));
      if (!m || !p) return null;
      const [atual] = await tx.select({ id: ministerioMembros.id, instrumentos: ministerioMembros.instrumentos }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, m.id), eq(ministerioMembros.membroId, p.id)));
      if (!atual) {
        await tx.insert(ministerioMembros).values({ igrejaId: ctx.igrejaId, ministerioId: m.id, membroId: p.id, instrumentos: [req.body.instrumento] });
      } else if (!atual.instrumentos.includes(req.body.instrumento)) {
        await tx.update(ministerioMembros).set({ instrumentos: [...atual.instrumentos, req.body.instrumento] }).where(eq(ministerioMembros.id, atual.id));
      }
      await auditar(tx, ctx, 'acrescentar_instrumento', 'ministerios', m.id, { membroId: p.id, instrumento: req.body.instrumento });
      return (await listarMinisterios(tx, m.id))[0]!;
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério ou pessoa não encontrado.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/membros/:membroId/mover', {
    schema: {
      summary: 'Passa uma pessoa deste ministério para outro (liderança)',
      description: 'Os instrumentos vão junto (somam aos que ela já tinha no outro). Lugares fixos daqui deixam de valer; '
        + 'as escalas futuras daqui ficam, e a resposta diz quantas são. A pessoa recebe aviso no celular.',
      tags: ['ministério'], operationId: 'moverDeMinisterio', security: seguranca,
      params: ParamMinisterio.extend({ membroId: z.uuid() }), body: MoverDeMinisterio,
      response: { 200: MovidoDeMinisterio, 401: Erro, 403: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (req.body.para === req.params.ministerioId) return res.code(422).send({ erro: 'mesmo_ministerio', mensagem: 'Escolha outro ministério.' });
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const mins = await tx.select({ id: ministerios.id, nome: ministerios.nome }).from(ministerios)
        .where(inArray(ministerios.id, [req.params.ministerioId, req.body.para]));
      const de = mins.find((x) => x.id === req.params.ministerioId);
      const para = mins.find((x) => x.id === req.body.para);
      const [atual] = await tx.select({ id: ministerioMembros.id, instrumentos: ministerioMembros.instrumentos }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, req.params.ministerioId), eq(ministerioMembros.membroId, req.params.membroId)));
      if (!de || !para || !atual) return null;
      const [la] = await tx.select({ id: ministerioMembros.id, instrumentos: ministerioMembros.instrumentos }).from(ministerioMembros)
        .where(and(eq(ministerioMembros.ministerioId, para.id), eq(ministerioMembros.membroId, req.params.membroId)));
      if (la) {
        await tx.update(ministerioMembros).set({ instrumentos: [...new Set([...la.instrumentos, ...atual.instrumentos])] }).where(eq(ministerioMembros.id, la.id));
      } else {
        await tx.insert(ministerioMembros).values({ igrejaId: ctx.igrejaId, ministerioId: para.id, membroId: req.params.membroId, instrumentos: atual.instrumentos });
      }
      await tx.delete(ministerioMembros).where(eq(ministerioMembros.id, atual.id));
      const { rows } = await tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM escalas e JOIN cultos c ON c.id = e.culto_id
        WHERE c.ministerio_id = ${de.id} AND e.membro_id = ${req.params.membroId} AND c.data >= now()`);
      await auditar(tx, ctx, 'mover', 'ministerios', para.id, { membroId: req.params.membroId, de: de.nome, para: para.nome });
      const [u] = await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, req.params.membroId));
      return { ministerio: (await listarMinisterios(tx, para.id))[0]!, escalasNaOrigem: rows[0]?.n ?? 0, avisar: u?.usuarioId && u.usuarioId !== ctx.usuarioId ? [u.usuarioId] : [], de: de.nome };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério ou pessoa não encontrado neste ministério.' });
    if (r.avisar.length && opcoes.push) {
      void opcoes.push.avisar(r.avisar, {
        titulo: `Você agora faz parte do ${r.ministerio.nome}`,
        escrito: !!r.ministerio.boasVindas?.trim(),
        corpo: corpoDeBoasVindas(r.ministerio.boasVindas, `A liderança passou você do ${r.de} para o ${r.ministerio.nome}. Toque para ver quem toca e os próximos encontros.`),
        url: `/ministerio/${r.ministerio.id}?igrejaId=${req.params.igrejaId}`, etiqueta: `entrou-${r.ministerio.id}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de quem mudou de ministério não saiu'));
    }
    return { ministerio: r.ministerio, escalasNaOrigem: r.escalasNaOrigem };
  });

  // ---------- Instrumentos da igreja ----------

  app.get('/igrejas/:igrejaId/instrumentos', {
    schema: {
      summary: 'Instrumentos que a igreja tem',
      tags: ['ministério'], operationId: 'listarInstrumentosIgreja', security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaInstrumentosIgreja, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) =>
      tx.select({ id: igrejaInstrumentos.id, instrumento: igrejaInstrumentos.instrumento, nome: igrejaInstrumentos.nome,
        quantidade: igrejaInstrumentos.quantidade })
        .from(igrejaInstrumentos).orderBy(asc(igrejaInstrumentos.instrumento), asc(igrejaInstrumentos.nome)));
    return { itens };
  });

  app.put('/igrejas/:igrejaId/instrumentos', {
    schema: {
      summary: 'Define a lista de instrumentos da igreja (liderança)',
      description: 'Substitui a lista inteira.',
      tags: ['ministério'], operationId: 'definirInstrumentosIgreja', security: seguranca,
      params: ParamIgreja, body: DefinirInstrumentosIgreja,
      response: { 200: ListaInstrumentosIgreja, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, async (tx) => {
      await tx.delete(igrejaInstrumentos).where(eq(igrejaInstrumentos.igrejaId, ctx.igrejaId));
      if (req.body.itens.length) {
        await tx.insert(igrejaInstrumentos).values(req.body.itens.map((i) => ({ ...i, igrejaId: ctx.igrejaId })));
      }
      await auditar(tx, ctx, 'definir_instrumentos', 'igrejas', ctx.igrejaId, req.body);
      return tx.select({ id: igrejaInstrumentos.id, instrumento: igrejaInstrumentos.instrumento, nome: igrejaInstrumentos.nome,
        quantidade: igrejaInstrumentos.quantidade })
        .from(igrejaInstrumentos).orderBy(asc(igrejaInstrumentos.instrumento), asc(igrejaInstrumentos.nome));
    });
    return { itens };
  });

  // ---------- Avatar ----------

  app.put('/eu/avatar', {
    schema: {
      summary: 'Salva (ou apaga, com null) o meu avatar em pixel art',
      description: 'O avatar é gerado no aparelho a partir da foto; a foto não é enviada.',
      tags: ['login'], operationId: 'definirAvatar', security: seguranca,
      body: DefinirAvatar,
      response: { 200: DefinirAvatar, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ avatar: req.body.avatar }).where(eq(usuarios.id, req.usuarioId!)));
    return { avatar: req.body.avatar };
  });

  // ---------- Meu perfil ----------

  app.put('/eu/nome', {
    schema: {
      summary: 'Muda o meu nome (como aparece na escala e para a igreja)',
      tags: ['login'], operationId: 'mudarNome', security: seguranca,
      body: MudarNome, response: { 200: MudarNome, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ nome: req.body.nome }).where(eq(usuarios.id, req.usuarioId!)));
    return { nome: req.body.nome };
  });

  app.put('/eu/aniversario', {
    schema: {
      summary: 'Marca o meu aniversário (só dia e mês) para a igreja ver',
      description: 'Envie {"aniversario":"03-12"} para 12 de março, ou null para esconder. O ano nunca é guardado aqui.',
      tags: ['login'], operationId: 'definirAniversario', security: seguranca,
      body: DefinirAniversario, response: { 200: DefinirAniversario, 401: Erro },
    },
  }, async (req) => {
    await comContexto(app.banco, { usuarioId: req.usuarioId! }, (tx) =>
      tx.update(usuarios).set({ aniversario: req.body.aniversario }).where(eq(usuarios.id, req.usuarioId!)));
    return { aniversario: req.body.aniversario };
  });

  app.get('/igrejas/:igrejaId/aniversariantes', {
    schema: {
      summary: 'Quem faz aniversário nos próximos dias',
      description: 'Só quem marcou o aniversário no perfil (dia e mês) e não é menor de 16. dias=0 mostra só hoje. Com `ministerio`, só quem participa daquele ministério.',
      tags: ['igrejas'], operationId: 'listarAniversariantes', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(0).max(366).default(30), ministerio: z.uuid().optional() }),
      response: { 200: ListaAniversariantes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => listarAniversariantes(tx, ctx.igrejaId, new Date(), req.query.dias, req.query.ministerio));
    return { dias: req.query.dias, itens };
  });

  app.get('/igrejas/:igrejaId/marcos-ministerio', {
    schema: {
      summary: 'Quem completa ano(s) de ministério nos próximos dias',
      description: 'Conta da primeira vez que a pessoa tocou no ministério (escala publicada que já passou, sem recusa e sem ser aprendiz). '
        + 'Só quem completa 1 ano ou mais. dias=0 mostra só hoje.',
      tags: ['igrejas'], operationId: 'listarMarcosMinisterio', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(0).max(366).default(30) }),
      response: { 200: ListaMarcosMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => listarMarcos(tx, new Date(), req.query.dias));
    return { dias: req.query.dias, itens };
  });

  app.get('/igrejas/:igrejaId/choques', {
    schema: {
      summary: 'Quem está escalado em dois encontros no mesmo horário (liderança)',
      description: 'Encontros a menos de 3 horas um do outro com a mesma pessoa escalada (sem contar recusas), de agora até `dias` à frente.',
      tags: ['igrejas'], operationId: 'listarChoques', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(1).max(180).default(60) }),
      response: { 200: ListaChoques, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const itens = await comContexto(app.banco, ctx, (tx) => listarChoques(tx, new Date(), req.query.dias));
    return { dias: req.query.dias, itens };
  });

  app.get('/igrejas/:igrejaId/convidados', {
    schema: {
      summary: 'Pessoas de fora que já tocaram na igreja (liderança)',
      description: 'Nome, contato, funções e quantas vezes, dos últimos `dias`, do mais recente ao mais antigo (até 30). Para chamar de novo sem digitar tudo.',
      tags: ['igrejas'], operationId: 'listarConvidados', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(730).default(365) }),
      response: { 200: ListaConvidados, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarConvidados(tx, req.query.dias)) };
  });

  app.put('/igrejas/:igrejaId/eu/limite', {
    schema: {
      summary: 'Até quantas vezes por mês eu topo ser escalado nesta igreja',
      description: 'O rodízio, os substitutos e as equipes deixam de fora quem já chegou no limite do mês; a escala avisa quando passa. null = sem limite.',
      tags: ['igrejas'], operationId: 'definirMeuLimite', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), body: MeuLimite,
      response: { 200: MeuLimite, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    await comContexto(app.banco, ctx, (tx) => tx.update(membros).set({ maxPorMes: req.body.maxPorMes })
      .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId))));
    return { maxPorMes: req.body.maxPorMes };
  });

  app.put('/igrejas/:igrejaId/eu/minimo', {
    schema: {
      summary: 'Pelo menos quantas vezes por mês eu quero ser escalado nesta igreja',
      description: 'Enquanto a pessoa não chega nesse número no mês do encontro, o rodízio e o "Montar o mês" põem ela na frente da fila. '
        + 'Não passa do limite "até N vezes" (422 se o mínimo for maior). null = tanto faz.',
      tags: ['igrejas'], operationId: 'definirMeuMinimo', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), body: MeuMinimo,
      response: { 200: MeuMinimo, 401: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const ok = await comContexto(app.banco, ctx, async (tx) => {
      const [eu] = await tx.select({ id: membros.id, max: membros.maxPorMes }).from(membros)
        .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId)));
      if (req.body.minPorMes !== null && eu!.max !== null && req.body.minPorMes > eu!.max) return false;
      await tx.update(membros).set({ minPorMes: req.body.minPorMes }).where(eq(membros.id, eu!.id));
      return true;
    });
    if (!ok) return res.code(422).send({ erro: 'minimo_maior', mensagem: 'O mínimo não pode passar do seu limite de vezes por mês.' });
    return { minPorMes: req.body.minPorMes };
  });

  app.put('/igrejas/:igrejaId/eu/junto', {
    schema: {
      summary: 'Vamos juntos: com quem desta igreja eu prefiro ser escalado',
      description: 'Até 5 pessoas da mesma igreja (família, carona). Quando dá, o rodízio põe no mesmo encontro, sem passar quem está bem atrás na fila. Lista vazia limpa.',
      tags: ['igrejas'], operationId: 'definirMeuJunto', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), body: MeuJunto,
      response: { 200: MeuJunto, 401: Erro, 404: Erro, 422: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [eu] = await tx.select({ id: membros.id }).from(membros)
        .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId)));
      const ids = req.body.membroIds.filter((m) => m !== eu!.id);
      const validos = ids.length ? await tx.select({ id: membros.id }).from(membros)
        .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.id, ids))) : [];
      if (validos.length !== ids.length) return null;
      await tx.update(membros).set({ juntoCom: ids }).where(eq(membros.id, eu!.id));
      return ids;
    });
    if (!r) return res.code(422).send({ erro: 'pessoa_invalida', mensagem: 'Só dá para escolher gente desta igreja.' });
    return { membroIds: r };
  });

  app.put('/igrejas/:igrejaId/eu/instrumentos', {
    schema: {
      summary: 'Marca o que eu toco nesta igreja',
      description: 'A liderança vê na lista de pessoas e o rodízio usa quando o culto não é de um ministério.',
      tags: ['igrejas'], operationId: 'definirMeusInstrumentos', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), body: MeusInstrumentos,
      response: { 200: MeusInstrumentos, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    await comContexto(app.banco, ctx, (tx) => tx.update(membros).set({ instrumentos: req.body.instrumentos })
      .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(membros.igrejaId, ctx.igrejaId))));
    return { instrumentos: req.body.instrumentos };
  });
};
