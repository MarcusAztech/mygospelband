import {
  AceitarConvite, AlterarPapel, Convite, CriarConvite, CriarIgreja, Erro, IdentidadeIgreja, IgrejaCriada, ListaMembros, Membro,
  AoRemoverMembro, CriarNotaMembro, FichaCompleta, ListaNotasMembro, NotaMembro,
} from '@mgb/contratos';
import { and, asc, count, eq, inArray, ne, sql } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { auditoria, convites, igrejas, membros, ministerioMembros, ministerios, notasMembro, usuarios } from '../db/esquema/index.js';
import { notasDoMembro } from '../servicos/notas-membro.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { listarMembros } from '../servicos/consultas.js';
import { fichaDoMembro } from '../servicos/ficha.js';
import { aoRemoverMembro } from '../servicos/ao-remover.js';
import { dataPorExtenso } from '../servicos/avisos.js';
import type { Push } from '../servicos/push.js';
import { csvDasPessoas } from '../servicos/planilha.js';
import { gerarCodigoConvite, paraSubdominio, sufixoAleatorio } from '../servicos/texto.js';

const ParamIgreja = z.object({ igrejaId: z.uuid() });
const seguranca = [{ bearer: [] }];

export const rotasIgrejas: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.post('/igrejas', {
    schema: {
      summary: 'Cria uma igreja; quem cria vira líder do ministério de louvor',
      tags: ['igrejas'],
      operationId: 'criarIgreja',
      security: seguranca,
      body: CriarIgreja,
      response: { 201: IgrejaCriada, 401: Erro },
    },
  }, async (req, res) => {
    const base = paraSubdominio(req.body.nome);
    // Tenta o nome limpo; se já existe, acrescenta um sufixo curto.
    for (const subdominio of [base, `${base}-${sufixoAleatorio()}`, `${base}-${sufixoAleatorio()}`]) {
      try {
        const id = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
          const r = await tx.execute<{ id: string }>(sql`select mgb_criar_igreja(${req.body.nome}, ${subdominio}) as id`);
          return r.rows[0]!.id;
        });
        return res.code(201).send({ id, nome: req.body.nome, subdominio });
      } catch (e) {
        if ((e as { cause?: { code?: string } }).cause?.code !== '23505') throw e;
      }
    }
    throw new Error('Não consegui gerar um subdomínio livre.');
  });

  app.post('/igrejas/:igrejaId/convites', {
    schema: {
      summary: 'Gera um código de convite para a igreja (só liderança)',
      description: 'O código vale para várias pessoas até vencer. Feito para mandar no grupo do ministério.',
      tags: ['igrejas'],
      operationId: 'criarConvite',
      security: seguranca,
      params: ParamIgreja,
      body: CriarConvite,
      response: { 201: Convite, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const expiraEm = new Date(Date.now() + req.body.validadeDias * 86_400_000);
    const convite = await comContexto(app.banco, ctx, async (tx) => {
      const [linha] = await tx.insert(convites)
        .values({ igrejaId: ctx.igrejaId, codigo: gerarCodigoConvite(), papel: req.body.papel, expiraEm })
        .returning();
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: 'criar', entidade: 'convites',
        entidadeId: linha!.id, depois: { papel: linha!.papel, expiraEm }, via: 'api',
      });
      return linha!;
    });
    return res.code(201).send({ codigo: convite.codigo, papel: convite.papel, expiraEm: convite.expiraEm.toISOString() });
  });

  app.put('/igrejas/:igrejaId/identidade', {
    schema: {
      summary: 'Define a cor da igreja (só liderança)',
      description: 'O app tira a cor da logo e manda aqui; os membros passam a ver o app com essa cor. null volta ao padrão.',
      tags: ['igrejas'],
      operationId: 'definirIdentidadeIgreja',
      security: seguranca,
      params: ParamIgreja,
      body: IdentidadeIgreja,
      response: { 200: IdentidadeIgreja, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const cor = req.body.cor?.toUpperCase() ?? null;
    await comContexto(app.banco, ctx, async (tx) => {
      await tx.update(igrejas).set({ cor }).where(eq(igrejas.id, ctx.igrejaId));
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: 'alterar', entidade: 'igrejas',
        entidadeId: ctx.igrejaId, depois: { cor }, via: 'api',
      });
    });
    return { cor };
  });

  app.post('/convites/aceitar', {
    schema: {
      summary: 'Entra numa igreja com o código de convite',
      tags: ['igrejas'],
      operationId: 'aceitarConvite',
      security: seguranca,
      body: AceitarConvite,
      response: { 200: z.object({ igrejaId: z.uuid() }), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const igrejaId = await comContexto(app.banco, { usuarioId: req.usuarioId! }, async (tx) => {
      const r = await tx.execute<{ id: string | null }>(sql`select mgb_aceitar_convite(${req.body.codigo}) as id`);
      return r.rows[0]?.id ?? null;
    });
    if (!igrejaId) {
      return res.code(404).send({ erro: 'convite_invalido', mensagem: 'Convite não encontrado ou vencido. Peça um novo ao líder.' });
    }
    return { igrejaId };
  });

  app.get('/igrejas/:igrejaId/membros', {
    schema: {
      summary: 'Lista os membros da igreja',
      tags: ['igrejas'],
      operationId: 'listarMembros',
      security: seguranca,
      params: ParamIgreja,
      response: { 200: ListaMembros, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return { itens: await comContexto(app.banco, ctx, (tx) => listarMembros(tx, ctx.igrejaId)) };
  });

  app.get('/igrejas/:igrejaId/membros/planilha', {
    schema: {
      summary: 'Pessoas da igreja em planilha CSV (liderança)',
      description: 'Uma linha por pessoa: nome, papel, ministérios, instrumentos, aniversário (sem o de menores de idade) e limites por mês. Sem e-mail nem telefone. Com `ministerio`, só quem participa daquele ministério. CSV com ";" que o Excel em português abre com dois cliques.',
      tags: ['igrejas'], operationId: 'pessoasPlanilha', security: seguranca,
      params: ParamIgreja, querystring: z.object({ ministerio: z.uuid().optional() }),
      response: { 200: z.string(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      let lista = await listarMembros(tx, ctx.igrejaId);
      let nome = 'pessoas';
      if (req.query.ministerio) {
        const [mi] = await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, req.query.ministerio));
        if (!mi) return null;
        const dele = new Set((await tx.select({ id: ministerioMembros.membroId }).from(ministerioMembros)
          .where(eq(ministerioMembros.ministerioId, req.query.ministerio))).map((l) => l.id));
        lista = lista.filter((m) => dele.has(m.id));
        nome = `pessoas-${paraSubdominio(mi.nome) || 'ministerio'}`;
      }
      const anivs = new Map((await tx.select({ id: usuarios.id, aniversario: usuarios.aniversario, menor: usuarios.eMenor }).from(usuarios)
        .where(inArray(usuarios.id, lista.length ? lista.map((m) => m.usuarioId) : ['00000000-0000-0000-0000-000000000000'])))
        .map((u) => [u.id, u.menor ? null : u.aniversario]));
      // Instrumentos: os da pessoa somados aos que ela toca nos ministérios.
      const noMinisterio = new Map<string, string[]>();
      for (const l of await tx.select({ id: ministerioMembros.membroId, instrumentos: ministerioMembros.instrumentos }).from(ministerioMembros)) {
        noMinisterio.set(l.id, [...(noMinisterio.get(l.id) ?? []), ...l.instrumentos]);
      }
      return { nome, csv: csvDasPessoas(lista.map((m) => ({
        ...m, instrumentos: [...new Set([...m.instrumentos, ...(noMinisterio.get(m.id) ?? [])])] as typeof m.instrumentos,
        aniversario: anivs.get(m.usuarioId) ?? null,
      }))) };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' });
    return res.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff')
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${r.nome}.csv"`).send(r.csv);
  });

  /** Quantas pessoas da liderança sobram se este membro deixar de ser liderança (dentro da transação). */
  const lideresSemEle = async (tx: Transacao, membroId: string) => {
    const r = await tx.select({ n: count() }).from(membros)
      .where(and(inArray(membros.papel, PAPEIS_GESTAO), ne(membros.id, membroId)));
    return r[0]?.n ?? 0;
  };
  const SEM_LIDER = { erro: 'sem_lideranca', mensagem: 'A igreja não pode ficar sem liderança. Passe a liderança para outra pessoa antes.' };

  app.patch('/igrejas/:igrejaId/membros/:membroId', {
    schema: {
      summary: 'Muda o papel de um membro (só liderança)',
      description: 'A igreja precisa continuar com pelo menos uma pessoa na liderança. Só um administrador dá o papel de administrador.',
      tags: ['igrejas'], operationId: 'alterarPapelMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }), body: AlterarPapel,
      response: { 200: Membro, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    if (req.body.papel === 'admin' && ctx.papel !== 'admin') {
      return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só um administrador pode dar o papel de administrador.' });
    }
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select().from(membros).where(eq(membros.id, req.params.membroId)).for('update');
      if (!m) return 'nao_achou' as const;
      if (m.papel === 'admin' && ctx.papel !== 'admin') return 'proibido' as const;
      const deixaLideranca = PAPEIS_GESTAO.includes(m.papel) && !PAPEIS_GESTAO.includes(req.body.papel);
      if (deixaLideranca && (await lideresSemEle(tx, m.id)) === 0) return 'sem_lider' as const;
      await tx.update(membros).set({ papel: req.body.papel }).where(eq(membros.id, m.id));
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: 'mudar_papel', entidade: 'membros',
        entidadeId: m.id, depois: { membroId: m.id, de: m.papel, papel: req.body.papel }, via: 'api',
      });
      const [u] = await tx.select({ nome: usuarios.nome, avatar: usuarios.avatar }).from(usuarios).where(eq(usuarios.id, m.usuarioId));
      return { id: m.id, usuarioId: m.usuarioId, nome: u?.nome ?? '', papel: req.body.papel, instrumentos: m.instrumentos, avatar: u?.avatar ?? null, maxPorMes: m.maxPorMes, minPorMes: m.minPorMes };
    });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Membro não encontrado.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só um administrador muda o papel de outro administrador.' });
    if (r === 'sem_lider') return res.code(409).send(SEM_LIDER);
    return r;
  });

  app.get('/igrejas/:igrejaId/membros/:membroId/ficha', {
    schema: {
      summary: 'Ficha de uma pessoa da igreja (liderança)',
      description: 'Dados, histórico de escalas dos últimos `dias` (vezes, recusas, veio/faltou, funções, músicas), próximas escalas e os dias em que avisou que não pode.',
      tags: ['igrejas'], operationId: 'verFichaMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }),
      querystring: z.object({ dias: z.coerce.number().int().min(7).max(730).default(180) }),
      response: { 200: FichaCompleta, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const ficha = await comContexto(app.banco, ctx, (tx) => fichaDoMembro(tx, ctx.igrejaId, req.params.membroId, req.query.dias));
    if (!ficha) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Essa pessoa não é desta igreja.' });
    return ficha;
  });

  app.get('/igrejas/:igrejaId/membros/:membroId/notas', {
    schema: {
      summary: 'Notas da liderança sobre uma pessoa (liderança)',
      description: 'Da mais nova para a mais velha. A própria pessoa não vê as notas sobre ela, mesmo sendo da liderança.',
      tags: ['igrejas'], operationId: 'notasDoMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }), response: { 200: ListaNotasMembro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ id: membros.id, usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, req.params.membroId));
      if (!m || m.usuarioId === ctx.usuarioId) return null;
      return { itens: await notasDoMembro(tx, m.id, ctx.usuarioId) };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Pessoa não encontrada.' });
    return r;
  });

  app.post('/igrejas/:igrejaId/membros/:membroId/notas', {
    schema: {
      summary: 'Escreve uma nota sobre uma pessoa (liderança)',
      description: 'Até 1.000 letras. Só a liderança lê; a pessoa não vê. Não dá para escrever sobre si mesmo.',
      tags: ['igrejas'], operationId: 'criarNotaMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }), body: CriarNotaMembro, response: { 201: NotaMembro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ id: membros.id, usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, req.params.membroId));
      if (!m || m.usuarioId === ctx.usuarioId) return null;
      const [n] = await tx.insert(notasMembro).values({ igrejaId: ctx.igrejaId, membroId: m.id, autorId: ctx.usuarioId, texto: req.body.texto })
        .returning({ id: notasMembro.id });
      // O histórico guarda só que houve uma nota, não o texto.
      await auditar(tx, ctx, 'anotar', 'membros', m.id, { membroId: m.id });
      return (await notasDoMembro(tx, m.id, ctx.usuarioId)).find((x) => x.id === n!.id)!;
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Pessoa não encontrada.' });
    return res.code(201).send(r);
  });

  app.delete('/igrejas/:igrejaId/notas-membro/:notaId', {
    schema: {
      summary: 'Apaga uma nota (liderança)',
      tags: ['igrejas'], operationId: 'apagarNotaMembro', security: seguranca,
      params: ParamIgreja.extend({ notaId: z.uuid() }), response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const apagou = await comContexto(app.banco, ctx, async (tx) =>
      (await tx.delete(notasMembro).where(eq(notasMembro.id, req.params.notaId)).returning({ id: notasMembro.id })).length > 0);
    if (!apagou) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Nota não encontrada.' });
    return res.code(204).send(null);
  });

  app.get('/igrejas/:igrejaId/membros/:membroId/ao-remover', {
    schema: {
      summary: 'O que some se a pessoa sair da igreja (liderança ou a própria pessoa)',
      description: 'Escalas futuras (a vaga fica aberta), ministérios, lugares fixos e tarefas que ficam sem responsável. Para mostrar antes de confirmar.',
      tags: ['igrejas'], operationId: 'verAoRemoverMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }),
      response: { 200: AoRemoverMembro, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select({ usuarioId: membros.usuarioId }).from(membros).where(eq(membros.id, req.params.membroId));
      if (!m) return 'nao_achou' as const;
      if (m.usuarioId !== ctx.usuarioId && !PAPEIS_GESTAO.includes(ctx.papel)) return 'proibido' as const;
      return (await aoRemoverMembro(tx, req.params.membroId)) ?? ('nao_achou' as const);
    });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Membro não encontrado.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só a liderança vê isso de outra pessoa.' });
    return r;
  });

  app.delete('/igrejas/:igrejaId/membros/:membroId', {
    schema: {
      summary: 'Tira alguém da igreja (liderança) ou sai da igreja (o próprio membro)',
      description: 'As escalas da pessoa nesta igreja saem junto (veja antes em GET .../ao-remover). Se ela estava em encontros marcados, '
        + 'a liderança recebe aviso no celular com as vagas que ficaram abertas. A igreja precisa continuar com pelo menos uma pessoa na liderança.',
      tags: ['igrejas'], operationId: 'removerMembro', security: seguranca,
      params: ParamIgreja.extend({ membroId: z.uuid() }),
      response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const gestao = PAPEIS_GESTAO.includes(ctx.papel);
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [m] = await tx.select().from(membros).where(eq(membros.id, req.params.membroId)).for('update');
      if (!m) return 'nao_achou' as const;
      const proprio = m.usuarioId === ctx.usuarioId;
      if (!proprio && !gestao) return 'proibido' as const;
      if (!proprio && m.papel === 'admin' && ctx.papel !== 'admin') return 'proibido' as const;
      if (PAPEIS_GESTAO.includes(m.papel) && (await lideresSemEle(tx, m.id)) === 0) return 'sem_lider' as const;
      const [u] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, m.usuarioId));
      // O nome vai junto: depois que a pessoa sai, o histórico não acha mais o membro.
      await tx.insert(auditoria).values({
        igrejaId: ctx.igrejaId, usuarioId: ctx.usuarioId, acao: proprio ? 'sair' : 'remover', entidade: 'membros',
        entidadeId: m.id, depois: { membroId: m.id, nome: u?.nome ?? null, papel: m.papel }, via: 'api',
      });
      const antes = await aoRemoverMembro(tx, m.id);
      await tx.delete(membros).where(eq(membros.id, m.id));
      const lideres = antes?.escalasFuturas.length
        ? (await tx.select({ id: membros.usuarioId }).from(membros)
          .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO), ne(membros.usuarioId, ctx.usuarioId)))).map((l) => l.id)
        : [];
      return { ok: true as const, proprio, antes, lideres: lideres.filter((x): x is string => !!x) };
    });
    if (r === 'nao_achou') return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Membro não encontrado.' });
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só a liderança tira alguém da igreja.' });
    if (r === 'sem_lider') return res.code(409).send(SEM_LIDER);
    const vagas = r.antes?.escalasFuturas ?? [];
    if (opcoes.push && vagas.length && r.lideres.length) {
      const primeiro = (r.antes?.nome ?? 'Alguém').split(' ')[0];
      const [p] = vagas;
      const mais = vagas.length > 1 ? ` e mais ${vagas.length - 1}` : '';
      void opcoes.push.avisar(r.lideres, {
        titulo: r.proprio ? `${primeiro} saiu da igreja` : `${primeiro} não faz mais parte da igreja`,
        corpo: `Ficou vaga de ${p!.funcao} em ${dataPorExtenso(p!.data)}${mais}: vale ver quem cobre.`,
        url: `/culto/${p!.cultoId}?igrejaId=${req.params.igrejaId}`, etiqueta: `escala-saiu-igreja-${req.params.membroId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push de quem saiu da igreja não saiu'));
    }
    return res.code(204).send(null);
  });
};
