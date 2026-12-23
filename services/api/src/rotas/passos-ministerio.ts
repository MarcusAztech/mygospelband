import { CopiarPassos, CriarPasso, Erro, ListaPassosMinisterio, MAX_PASSOS_MINISTERIO, MudarPasso, PassoMinisterio, PassosDasPessoas, PassosPendentes } from '@mgb/contratos';
import { and, count, eq, inArray, max } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto, type Transacao } from '../db/cliente.js';
import { membros, ministerioPassos, ministerioPassosFeitos, ministerios, usuarios } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { acessoAoMinisterio } from '../servicos/metas-ministerio.js';
import { listarPassos, meusPassosPendentes, passosDasPessoas } from '../servicos/passos-ministerio.js';
import type { Push } from '../servicos/push.js';

const seguranca = [{ bearer: [] }];
const ParamMinisterio = z.object({ igrejaId: z.uuid(), ministerioId: z.uuid() });
const ParamPasso = ParamMinisterio.extend({ passoId: z.uuid() });
const semMinisterio = { erro: 'nao_encontrado', mensagem: 'Ministério não encontrado.' };
const semPasso = { erro: 'nao_encontrado', mensagem: 'Passo não encontrado.' };
const soLideranca = { erro: 'sem_permissao', mensagem: 'Só a liderança mexe nos primeiros passos do ministério.' };

async function lerPasso(tx: Transacao, ministerioId: string, passoId: string): Promise<PassoMinisterio | null> {
  return (await listarPassos(tx, ministerioId))?.itens.find((p) => p.id === passoId) ?? null;
}

/** Primeiros passos no ministério: a liderança define; cada pessoa marca os seus. Quem termina todos, a liderança fica sabendo. */
export const rotasPassosMinisterio: FastifyPluginAsyncZod<{ push?: Push }> = async (app, opcoes) => {
  app.addHook('onRequest', app.exigirLogin);

  app.get('/igrejas/:igrejaId/eu/passos', {
    schema: {
      summary: 'Meus primeiros passos que faltam',
      description: 'Para o Hoje: em cada ministério de que a pessoa faz parte e tem passo por fazer, o próximo, com quantos já fez de quantos.',
      tags: ['ministério'], operationId: 'meusPassosPendentes', security: seguranca,
      params: z.object({ igrejaId: z.uuid() }), response: { 200: PassosPendentes, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    return comContexto(app.banco, ctx, (tx) => meusPassosPendentes(tx));
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/passos', {
    schema: {
      summary: 'Primeiros passos no ministério',
      description: 'Na ordem, com o que quem pediu já fez. A liderança vê também quantas pessoas fizeram cada passo. Para quem é do ministério ou da liderança.',
      tags: ['ministério'], operationId: 'listarPassosMinisterio', security: seguranca,
      params: ParamMinisterio, response: { 200: ListaPassosMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => listarPassos(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.get('/igrejas/:igrejaId/ministerios/:ministerioId/passos/pessoas', {
    schema: {
      summary: 'Como cada pessoa está nos primeiros passos (liderança)',
      description: 'Cada pessoa do ministério com conta e quantos passos já fez, quem fez menos primeiro.',
      tags: ['ministério'], operationId: 'passosDasPessoas', security: seguranca,
      params: ParamMinisterio, response: { 200: PassosDasPessoas, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, (tx) => passosDasPessoas(tx, req.params.ministerioId));
    return r ?? res.code(404).send(semMinisterio);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/passos', {
    schema: {
      summary: 'Criar um primeiro passo (liderança)',
      description: `Entra no fim da lista. Até ${MAX_PASSOS_MINISTERIO} passos por ministério.`,
      tags: ['ministério'], operationId: 'criarPassoMinisterio', security: seguranca,
      params: ParamMinisterio, body: CriarPasso, response: { 201: PassoMinisterio, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const a = await acessoAoMinisterio(tx, req.params.ministerioId);
      if (!a.existe || !(a.dele || a.lideranca)) return 'nao' as const;
      if (!a.lideranca) return 'proibido' as const;
      const [n] = await tx.select({ n: count(), ultima: max(ministerioPassos.ordem) }).from(ministerioPassos)
        .where(eq(ministerioPassos.ministerioId, req.params.ministerioId));
      if ((n?.n ?? 0) >= MAX_PASSOS_MINISTERIO) return 'cheio' as const;
      const [p] = await tx.insert(ministerioPassos).values({
        igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, titulo: req.body.titulo,
        ordem: n?.n ? (n.ultima ?? 0) + 1 : 0,
      }).returning({ id: ministerioPassos.id });
      return (await lerPasso(tx, req.params.ministerioId, p!.id))!;
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    if (r === 'cheio') return res.code(409).send({ erro: 'muitos_passos', mensagem: `Cada ministério tem até ${MAX_PASSOS_MINISTERIO} primeiros passos.` });
    return res.code(201).send(r);
  });

  app.post('/igrejas/:igrejaId/ministerios/:ministerioId/passos/copiar', {
    schema: {
      summary: 'Copiar os primeiros passos de outro ministério (liderança)',
      description: `Traz para o fim da lista os passos do outro ministério que ainda não existem aqui com o mesmo título, até ${MAX_PASSOS_MINISTERIO}. Precisa liderar os dois.`,
      tags: ['ministério'], operationId: 'copiarPassosMinisterio', security: seguranca,
      params: ParamMinisterio, body: CopiarPassos, response: { 200: ListaPassosMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const aqui = await listarPassos(tx, req.params.ministerioId);
      if (!aqui) return 'nao' as const;
      const de = await listarPassos(tx, req.body.deMinisterioId);
      if (!de || req.body.deMinisterioId === req.params.ministerioId) return 'nao' as const;
      if (!aqui.lideranca || !de.lideranca) return 'proibido' as const;
      const titulos = new Set(aqui.itens.map((p) => p.titulo.toLocaleLowerCase('pt-BR')));
      const novos = de.itens.filter((p) => !titulos.has(p.titulo.toLocaleLowerCase('pt-BR'))).slice(0, Math.max(0, MAX_PASSOS_MINISTERIO - aqui.itens.length));
      const inicio = aqui.itens.length ? Math.max(...aqui.itens.map((p) => p.ordem)) + 1 : 0;
      if (novos.length) {
        await tx.insert(ministerioPassos).values(novos.map((p, i) => ({
          igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId, titulo: p.titulo, ordem: inicio + i,
        })));
      }
      return (await listarPassos(tx, req.params.ministerioId))!;
    });
    if (r === 'nao') return res.code(404).send(semMinisterio);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    return r;
  });

  app.patch('/igrejas/:igrejaId/ministerios/:ministerioId/passos/:passoId', {
    schema: {
      summary: 'Mudar um primeiro passo (liderança)',
      description: 'Muda o título ou a posição na lista.',
      tags: ['ministério'], operationId: 'mudarPassoMinisterio', security: seguranca,
      params: ParamPasso, body: MudarPasso, response: { 200: PassoMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const antes = await lerPasso(tx, req.params.ministerioId, req.params.passoId);
      if (!antes) return 'nao' as const;
      if (!(await acessoAoMinisterio(tx, req.params.ministerioId)).lideranca) return 'proibido' as const;
      await tx.update(ministerioPassos).set({ titulo: req.body.titulo ?? antes.titulo, ordem: req.body.ordem ?? antes.ordem })
        .where(and(eq(ministerioPassos.id, antes.id), eq(ministerioPassos.ministerioId, req.params.ministerioId)));
      return (await lerPasso(tx, req.params.ministerioId, antes.id))!;
    });
    if (r === 'nao') return res.code(404).send(semPasso);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    return r;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/passos/:passoId', {
    schema: {
      summary: 'Apagar um primeiro passo (liderança)',
      description: 'Some também o que cada pessoa tinha marcado nele.',
      tags: ['ministério'], operationId: 'apagarPassoMinisterio', security: seguranca,
      params: ParamPasso, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await lerPasso(tx, req.params.ministerioId, req.params.passoId))) return 'nao' as const;
      if (!(await acessoAoMinisterio(tx, req.params.ministerioId)).lideranca) return 'proibido' as const;
      await tx.delete(ministerioPassos).where(and(eq(ministerioPassos.id, req.params.passoId), eq(ministerioPassos.ministerioId, req.params.ministerioId)));
      return 'ok' as const;
    });
    if (r === 'nao') return res.code(404).send(semPasso);
    if (r === 'proibido') return res.code(403).send(soLideranca);
    return res.code(204).send(null);
  });

  app.put('/igrejas/:igrejaId/ministerios/:ministerioId/passos/:passoId/feito', {
    schema: {
      summary: 'Marcar que fiz este passo',
      description: 'Para quem é do ministério. Ao marcar o último que faltava, a liderança recebe aviso no celular.',
      tags: ['ministério'], operationId: 'marcarPassoFeito', security: seguranca,
      params: ParamPasso, response: { 200: PassoMinisterio, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const lista = await listarPassos(tx, req.params.ministerioId);
      const antes = lista?.itens.find((p) => p.id === req.params.passoId);
      if (!lista || !antes) return 'nao' as const;
      if (!lista.doMinisterio) return 'proibido' as const;
      if (antes.feito) return { passo: antes, avisar: [] as string[], nome: '', ministerio: '' };
      await tx.insert(ministerioPassosFeitos).values({
        passoId: antes.id, usuarioId: ctx.usuarioId, igrejaId: ctx.igrejaId, ministerioId: req.params.ministerioId,
      }).onConflictDoNothing();
      const terminou = lista.itens.every((p) => p.feito || p.id === antes.id);
      let avisar: string[] = [];
      let nome = '';
      let ministerio = '';
      if (terminou) {
        const [mi] = await tx.select({ nome: ministerios.nome, liderId: ministerios.liderId }).from(ministerios).where(eq(ministerios.id, req.params.ministerioId));
        const lideres = await tx.select({ id: membros.usuarioId }).from(membros)
          .where(and(eq(membros.igrejaId, ctx.igrejaId), inArray(membros.papel, PAPEIS_GESTAO)));
        const [eu] = await tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, ctx.usuarioId));
        avisar = [...new Set([...lideres.map((l) => l.id), mi?.liderId].filter((x): x is string => !!x && x !== ctx.usuarioId))];
        nome = eu?.nome ?? 'Alguém';
        ministerio = mi?.nome ?? 'ministério';
      }
      return { passo: (await lerPasso(tx, req.params.ministerioId, antes.id))!, avisar, nome, ministerio };
    });
    if (r === 'nao') return res.code(404).send(semPasso);
    if (r === 'proibido') return res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem é do ministério marca os primeiros passos.' });
    if (opcoes.push && r.avisar.length) {
      void opcoes.push.avisar(r.avisar, {
        titulo: `✅ ${r.nome} fez os primeiros passos`, corpo: `No ${r.ministerio}. Toque para ver como está cada pessoa.`,
        url: `/ministerio/${req.params.ministerioId}?igrejaId=${req.params.igrejaId}&aba=cuidar`, etiqueta: `passos-${req.params.ministerioId}-${ctx.usuarioId}`,
      }).catch((erro: unknown) => app.log.warn({ err: erro }, 'push dos primeiros passos não saiu'));
    }
    return r.passo;
  });

  app.delete('/igrejas/:igrejaId/ministerios/:ministerioId/passos/:passoId/feito', {
    schema: {
      summary: 'Desmarcar um passo',
      description: 'Tira a marca de feito que a própria pessoa tinha posto.',
      tags: ['ministério'], operationId: 'desmarcarPassoFeito', security: seguranca,
      params: ParamPasso, response: { 200: PassoMinisterio, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
    if (!ctx) return;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      if (!(await lerPasso(tx, req.params.ministerioId, req.params.passoId))) return null;
      await tx.delete(ministerioPassosFeitos).where(and(eq(ministerioPassosFeitos.passoId, req.params.passoId), eq(ministerioPassosFeitos.usuarioId, ctx.usuarioId)));
      return lerPasso(tx, req.params.ministerioId, req.params.passoId);
    });
    return r ?? res.code(404).send(semPasso);
  });
};
