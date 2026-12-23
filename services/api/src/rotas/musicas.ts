import { AnotacaoMusica, CriarMusicaIgreja, CriarMusicasEmLote, DadosDoLink, DefinirSituacao, Erro, Link, ListaAnotacoes, ListaMusicas, ListaMusicasEncontradas, MarcarMomentos, MomentosMarcados, Musica, MusicasCriadas, RelatorioMusicas, SalvarAnotacao, SalvarMusica, SalvarVersao, SugerirMusica, VezesDaMusica } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { musicas, repertorioItens } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { anotar, minhasAnotacoes } from '../servicos/anotacoes.js';
import { auditar } from '../servicos/auditoria.js';
import { BuscaMusicas, type BuscarComAgente } from '../servicos/busca-musicas.js';
import { juntarMusicas } from '../servicos/juntar-musicas.js';
import { lerLink, type Buscar } from '../servicos/links.js';
import { apagarVersao, buscarMusica, definirSituacao, listarMusicasDaIgreja, listarMusicasPublicas, marcarMomentos, relatorioMusicas, salvarVersao, vezesDaMusica } from '../servicos/musicas.js';
import { sugerir, tirarSugestao } from '../servicos/sugestoes-musica.js';

const seguranca = [{ bearer: [] }];
const ParamIgreja = z.object({ igrejaId: z.uuid() });
const ParamMusica = ParamIgreja.extend({ musicaId: z.uuid() });
const ParamVersao = ParamMusica.extend({ versaoId: z.uuid() });
const semMusica = { erro: 'nao_encontrado', mensagem: 'Música não encontrada.' };
const semVersao = { erro: 'nao_encontrado', mensagem: 'Versão não encontrada.' };

export const rotasMusicas: FastifyPluginAsyncZod<{ buscarLink?: Buscar; buscarMusicas?: BuscarComAgente }> = async (app, opcoes) => {
  const busca = new BuscaMusicas(opcoes.buscarMusicas);

  // Catálogo público ("Nosso" e "Da comunidade"). Não precisa de login.
  app.get('/musicas', {
    schema: {
      summary: 'Lista o catálogo público de músicas',
      tags: ['músicas'],
      operationId: 'listarMusicasPublicas',
      querystring: z.object({ limite: z.coerce.number().int().min(1).max(100).default(50) }),
      response: { 200: ListaMusicas },
    },
  }, async (req) => ({ itens: await listarMusicasPublicas(app.banco, req.query.limite) }));

  await app.register(async (privado: typeof app) => {
    privado.addHook('onRequest', app.exigirLogin);

    privado.get('/links/dados', {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        summary: 'Lê título, artista e versão de um link (Cifra Club, Spotify, YouTube)',
        description: 'Só dados da música, para preencher o cadastro. Não copia letra, cifra nem áudio.',
        tags: ['músicas'], operationId: 'lerLinkDeMusica', security: seguranca,
        querystring: z.object({ url: Link }),
        response: { 200: DadosDoLink, 400: Erro, 401: Erro },
      },
    }, async (req, res) => {
      const dados = await lerLink(req.query.url, opcoes.buscarLink);
      return dados ?? res.code(400).send({ erro: 'link_invalido', mensagem: 'Esse link não é válido.' });
    });

    privado.get('/musicas/busca', {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        summary: 'Procura gravações por nome ou artista (MusicBrainz)',
        description: 'Só dados da música, para preencher o cadastro. Não traz letra, cifra nem áudio.',
        tags: ['músicas'], operationId: 'buscarMusicas', security: seguranca,
        querystring: z.object({ termo: z.string().trim().min(3).max(100) }),
        response: { 200: ListaMusicasEncontradas, 400: Erro, 401: Erro, 429: Erro, 503: Erro },
      },
    }, async (req, res) => {
      const itens = await busca.procurar(req.query.termo);
      return itens ? { itens } : res.code(503).send({ erro: 'busca_fora', mensagem: 'A busca não respondeu agora. Tente de novo ou preencha à mão.' });
    });

    privado.get('/igrejas/:igrejaId/musicas', {
      schema: {
        summary: 'Catálogo que a igreja enxerga: público mais o da igreja, com as versões',
        tags: ['músicas'], operationId: 'listarMusicasDaIgreja', security: seguranca,
        params: ParamIgreja,
        querystring: z.object({ limite: z.coerce.number().int().min(1).max(1000).default(100) }),
        response: { 200: ListaMusicas, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return { itens: await comContexto(app.banco, ctx, (tx) => listarMusicasDaIgreja(tx, ctx.igrejaId, req.query.limite)) };
    });

    privado.get('/igrejas/:igrejaId/relatorio-musicas', {
      schema: {
        summary: 'O que a igreja tocou nos últimos dias, com autores e quantas vezes',
        description: 'Conta os cultos e eventos que já passaram; ensaio não entra. Música repetida no mesmo culto conta uma vez.',
        tags: ['músicas'], operationId: 'relatorioMusicas', security: seguranca,
        params: ParamIgreja,
        querystring: z.object({ dias: z.coerce.number().int().min(7).max(366).default(90) }),
        response: { 200: RelatorioMusicas, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return comContexto(app.banco, ctx, (tx) => relatorioMusicas(tx, ctx.igrejaId, req.query.dias));
    });

    privado.get('/igrejas/:igrejaId/musicas/:musicaId', {
      schema: {
        summary: 'Uma música com as versões da igreja',
        tags: ['músicas'], operationId: 'verMusica', security: seguranca,
        params: ParamMusica, response: { 200: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const m = await comContexto(app.banco, ctx, (tx) => buscarMusica(tx, req.params.musicaId));
      return m ?? res.code(404).send(semMusica);
    });

    privado.get('/igrejas/:igrejaId/musicas/:musicaId/vezes', {
      schema: {
        summary: 'Quando a igreja tocou a música, em que tom, em que versão e quem cantou',
        description: 'Até 100 cultos e eventos, do mais novo ao mais antigo, com os já marcados. Ensaio não entra.',
        tags: ['músicas'], operationId: 'vezesDaMusica', security: seguranca,
        params: ParamMusica, response: { 200: VezesDaMusica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return { itens: await comContexto(app.banco, ctx, (tx) => vezesDaMusica(tx, req.params.musicaId)) };
    });

    privado.post('/igrejas/:igrejaId/musicas', {
      schema: {
        summary: 'Cadastra uma música no banco "Da igreja" (qualquer membro)',
        description: 'A origem é obrigatória: diz de onde veio a música e quem liberou. Aceita as versões junto; a primeira é a principal.',
        tags: ['músicas'], operationId: 'criarMusicaDaIgreja', security: seguranca,
        params: ParamIgreja, body: CriarMusicaIgreja,
        response: { 201: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const { versao, outrasVersoes = [], ...dados } = req.body;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        const [linha] = await tx.insert(musicas).values({ ...dados, igrejaId: ctx.igrejaId, camada: 'igreja' }).returning({ id: musicas.id });
        if (versao) await salvarVersao(tx, ctx.igrejaId, linha!.id, { ...versao, principal: true });
        for (const v of outrasVersoes) await salvarVersao(tx, ctx.igrejaId, linha!.id, { ...v, principal: false });
        await auditar(tx, ctx, 'criar', 'musicas', linha!.id, req.body);
        return (await buscarMusica(tx, linha!.id))!;
      });
      return res.code(201).send(m);
    });

    privado.post('/igrejas/:igrejaId/musicas/lote', {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        summary: 'Cadastra várias músicas de uma vez no banco "Da igreja" (qualquer membro)',
        description: 'Entram todas ou nenhuma. Não procura repetidas: quem envia confere antes.',
        tags: ['músicas'], operationId: 'criarMusicasEmLote', security: seguranca,
        params: ParamIgreja, body: CriarMusicasEmLote,
        response: { 201: MusicasCriadas, 400: Erro, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const ids = await comContexto(app.banco, ctx, async (tx) => {
        const criadas: string[] = [];
        for (const { versao, outrasVersoes = [], ...dados } of req.body.itens) {
          const [linha] = await tx.insert(musicas).values({ ...dados, igrejaId: ctx.igrejaId, camada: 'igreja' }).returning({ id: musicas.id });
          if (versao) await salvarVersao(tx, ctx.igrejaId, linha!.id, { ...versao, principal: true });
          for (const v of outrasVersoes) await salvarVersao(tx, ctx.igrejaId, linha!.id, { ...v, principal: false });
          criadas.push(linha!.id);
        }
        // Uma linha só no histórico: 300 iguais esconderiam o resto.
        await auditar(tx, ctx, 'criar_lote', 'musicas', criadas[0]!, { quantas: criadas.length, ids: criadas });
        return criadas;
      });
      return res.code(201).send({ ids });
    });

    privado.put('/igrejas/:igrejaId/musicas/momentos', {
      schema: {
        summary: 'Marca o momento do culto de várias músicas da igreja de uma vez (qualquer membro)',
        description: 'Põe ou tira só os momentos enviados. Músicas do catálogo público e de outra igreja ficam como estão.',
        tags: ['músicas'], operationId: 'marcarMomentos', security: seguranca,
        params: ParamIgreja, body: MarcarMomentos,
        response: { 200: MomentosMarcados, 400: Erro, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return comContexto(app.banco, ctx, async (tx) => {
        const ids = await marcarMomentos(tx, ctx.igrejaId, req.body.mudancas);
        if (ids.length) await auditar(tx, ctx, 'momentos', 'musicas', ids[0]!, { quantas: ids.length, mudancas: req.body.mudancas });
        return { mudaram: ids.length };
      });
    });

    privado.put('/igrejas/:igrejaId/musicas/:musicaId', {
      schema: {
        summary: 'Altera uma música da igreja (qualquer membro)',
        description: 'Músicas do catálogo público não mudam aqui; para elas, cadastre uma versão da igreja.',
        tags: ['músicas'], operationId: 'alterarMusica', security: seguranca,
        params: ParamMusica, body: SalvarMusica,
        response: { 200: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        // O RLS impede alterar o catálogo público e músicas de outra igreja: aí nenhuma linha muda.
        const r = await tx.update(musicas).set(req.body).where(eq(musicas.id, req.params.musicaId)).returning({ id: musicas.id });
        if (!r.length) return null;
        await auditar(tx, ctx, 'alterar', 'musicas', req.params.musicaId, req.body);
        return buscarMusica(tx, req.params.musicaId);
      });
      return m ?? res.code(404).send(semMusica);
    });

    privado.delete('/igrejas/:igrejaId/musicas/:musicaId', {
      schema: {
        summary: 'Apaga uma música da igreja (liderança)',
        description: 'Recusa se a música está em algum repertório.',
        tags: ['músicas'], operationId: 'apagarMusica', security: seguranca,
        params: ParamMusica, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro, 409: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      const r = await comContexto(app.banco, ctx, async (tx) => {
        const [usada] = await tx.select({ id: repertorioItens.id }).from(repertorioItens)
          .where(eq(repertorioItens.musicaId, req.params.musicaId)).limit(1);
        if (usada) return 'usada' as const;
        const apagadas = await tx.delete(musicas).where(eq(musicas.id, req.params.musicaId)).returning({ titulo: musicas.titulo });
        if (!apagadas.length) return 'nada' as const;
        await auditar(tx, ctx, 'apagar', 'musicas', req.params.musicaId, apagadas[0]);
        return 'ok' as const;
      });
      if (r === 'usada') return res.code(409).send({ erro: 'em_uso', mensagem: 'Essa música está em um repertório. Tire de lá antes de apagar ou, se a igreja não toca mais, marque como "Guardada".' });
      if (r === 'nada') return res.code(404).send(semMusica);
      return res.code(204).send(null);
    });

    privado.post('/igrejas/:igrejaId/musicas/:musicaId/juntar', {
      schema: {
        summary: 'Junta uma música repetida nesta e apaga a repetida (liderança)',
        description: 'Versões, letras, partituras, repertórios, treinos e sugestões da repetida passam para esta. Não tem volta.',
        tags: ['músicas'], operationId: 'juntarMusicas', security: seguranca,
        params: ParamMusica, body: z.object({ repetidaId: z.uuid() }),
        response: { 200: Musica, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      const { musicaId } = req.params;
      const r = await comContexto(app.banco, ctx, async (tx) => {
        const junta = await juntarMusicas(tx, ctx.igrejaId, musicaId, req.body.repetidaId);
        if (junta.resultado !== 'ok') return junta.resultado;
        // O cadastro da repetida fica inteiro no histórico, com a origem declarada.
        await auditar(tx, ctx, 'juntar', 'musicas', musicaId, { titulo: junta.repetida.titulo, repetida: junta.repetida });
        return (await buscarMusica(tx, musicaId))!;
      });
      if (r === 'nada') return res.code(404).send(semMusica);
      if (r === 'publicada') return res.code(409).send({ erro: 'publicada', mensagem: 'A repetida está publicada na comunidade. Escolha ela para ficar ou retire da comunidade antes.' });
      return r;
    });

    privado.put('/igrejas/:igrejaId/musicas/:musicaId/situacao', {
      schema: {
        summary: 'Marca a música como "aprendendo" ou "guardada" na igreja (liderança)',
        description: 'Vale só para esta igreja, também em música do catálogo público. Nula = no repertório da igreja. Guardar não apaga nada.',
        tags: ['músicas'], operationId: 'definirSituacaoDaMusica', security: seguranca,
        params: ParamMusica, body: DefinirSituacao, response: { 200: Musica, 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        const antes = await buscarMusica(tx, req.params.musicaId);
        if (!antes) return null;
        const { situacao } = req.body;
        if (antes.situacao === situacao) return antes;
        await definirSituacao(tx, ctx.igrejaId, antes.id, situacao);
        await auditar(tx, ctx, 'situacao', 'musicas', antes.id, { titulo: antes.titulo, situacao });
        return buscarMusica(tx, antes.id);
      });
      return m ?? res.code(404).send(semMusica);
    });

    // ---------- Sugestões ----------

    privado.put('/igrejas/:igrejaId/musicas/:musicaId/sugestao', {
      schema: {
        summary: 'Sugere a música para o repertório (qualquer membro)',
        description: 'Uma sugestão por pessoa em cada música. Ela sai da lista quando a música entra num culto ou evento posterior ao pedido.',
        tags: ['músicas'], operationId: 'sugerirMusica', security: seguranca,
        params: ParamMusica, body: SugerirMusica, response: { 200: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        const antes = await buscarMusica(tx, req.params.musicaId);
        if (!antes) return null;
        await sugerir(tx, ctx, antes.id, req.body.recado);
        if (!antes.sugestao?.minha) await auditar(tx, ctx, 'sugerir', 'musicas', antes.id, { titulo: antes.titulo });
        return buscarMusica(tx, antes.id);
      });
      return m ?? res.code(404).send(semMusica);
    });

    privado.delete('/igrejas/:igrejaId/musicas/:musicaId/sugestao', {
      schema: {
        summary: 'Tira a própria sugestão; com todas=1, a liderança dispensa a de todos',
        tags: ['músicas'], operationId: 'tirarSugestaoDeMusica', security: seguranca,
        params: ParamMusica, querystring: z.object({ todas: z.enum(['0', '1']).default('0') }),
        response: { 200: Musica, 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const todas = req.query.todas === '1';
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, todas ? PAPEIS_GESTAO : undefined);
      if (!ctx) return;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        const havia = await tirarSugestao(tx, ctx, req.params.musicaId, todas);
        const depois = await buscarMusica(tx, req.params.musicaId);
        if (havia && todas && depois) await auditar(tx, ctx, 'dispensar_sugestao', 'musicas', depois.id, { titulo: depois.titulo });
        return depois;
      });
      return m ?? res.code(404).send(semMusica);
    });

    // ---------- Anotações de cada pessoa ----------

    privado.get('/igrejas/:igrejaId/anotacoes', {
      schema: {
        summary: 'As minhas anotações nas músicas',
        description: 'Só quem escreveu vê. Nem a liderança tem acesso.',
        tags: ['músicas'], operationId: 'listarMinhasAnotacoes', security: seguranca,
        params: ParamIgreja, response: { 200: ListaAnotacoes, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      return { itens: await comContexto(app.banco, ctx, minhasAnotacoes) };
    });

    privado.put('/igrejas/:igrejaId/musicas/:musicaId/anotacao', {
      schema: {
        summary: 'Guarda a minha anotação na música; texto vazio apaga',
        description: 'O texto é pessoal e não vai para o histórico da igreja.',
        tags: ['músicas'], operationId: 'salvarMinhaAnotacao', security: seguranca,
        params: ParamMusica, body: SalvarAnotacao, response: { 200: AnotacaoMusica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const { musicaId } = req.params;
      const { texto } = req.body;
      const existe = await comContexto(app.banco, ctx, async (tx) => {
        if (!(await buscarMusica(tx, musicaId))) return false;
        await anotar(tx, ctx, musicaId, texto);
        return true;
      });
      return existe ? { musicaId, texto } : res.code(404).send(semMusica);
    });

    // ---------- Versões ----------

    privado.post('/igrejas/:igrejaId/musicas/:musicaId/versoes', {
      schema: {
        summary: 'Cadastra uma versão da igreja para a música (qualquer membro)',
        description: 'Vale também para músicas do catálogo público. A primeira versão vira a principal.',
        tags: ['músicas'], operationId: 'criarVersao', security: seguranca,
        params: ParamMusica, body: SalvarVersao, response: { 201: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const { musicaId } = req.params;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        if (!(await buscarMusica(tx, musicaId))) return null;
        const id = await salvarVersao(tx, ctx.igrejaId, musicaId, req.body);
        await auditar(tx, ctx, 'criar', 'musica_versoes', id!, req.body);
        return buscarMusica(tx, musicaId);
      });
      return m ? res.code(201).send(m) : res.code(404).send(semMusica);
    });

    privado.put('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId', {
      schema: {
        summary: 'Altera uma versão da igreja (qualquer membro)',
        tags: ['músicas'], operationId: 'alterarVersao', security: seguranca,
        params: ParamVersao, body: SalvarVersao, response: { 200: Musica, 401: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId);
      if (!ctx) return;
      const { musicaId, versaoId } = req.params;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        if (!(await salvarVersao(tx, ctx.igrejaId, musicaId, req.body, versaoId))) return null;
        await auditar(tx, ctx, 'alterar', 'musica_versoes', versaoId, req.body);
        return buscarMusica(tx, musicaId);
      });
      return m ?? res.code(404).send(semVersao);
    });

    privado.delete('/igrejas/:igrejaId/musicas/:musicaId/versoes/:versaoId', {
      schema: {
        summary: 'Apaga uma versão da igreja (liderança)',
        description: 'Repertórios que usavam a versão continuam com a música, sem versão indicada.',
        tags: ['músicas'], operationId: 'apagarVersao', security: seguranca,
        params: ParamVersao, response: { 200: Musica, 401: Erro, 403: Erro, 404: Erro },
      },
    }, async (req, res) => {
      const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
      if (!ctx) return;
      const { musicaId, versaoId } = req.params;
      const m = await comContexto(app.banco, ctx, async (tx) => {
        if (!(await apagarVersao(tx, ctx.igrejaId, musicaId, versaoId))) return null;
        await auditar(tx, ctx, 'apagar', 'musica_versoes', versaoId);
        return buscarMusica(tx, musicaId);
      });
      return m ?? res.code(404).send(semVersao);
    });
  });
};
