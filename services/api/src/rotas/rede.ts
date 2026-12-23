import {
  AbrirVaga, AvaliacoesDaPessoa, AvaliarNaRede, BuscarMusicos, BuscarVagas, Cidade, ConviteAberto, ConviteRede, CriarConviteRede, DecidirDenunciaRede, DenunciarNaRede, Erro, InformarNascimento, ListaBloqueados, ListaCidades,
  ListaConvitesRede, ListaDenunciasRede, ListaMusicosPerto, ListaVagasRede, MandarMensagemRede, MensagemRede, MinhaRede, MudarBloqueio, MudarVaga, nomeDaCidade, OferecerNaVaga, Posicao, ResponderAvaliacaoRede, ResponderConviteRede, SalvarPerfilRede, VagaRedeAberta, VagaCriada,
} from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { buscarCidades, cidadeMaisPerto } from '../conteudo/cidades.js';
import { comContexto, type Transacao } from '../db/cliente.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { informarNascimento, nascimentoPossivel } from '../servicos/consentimento.js';
import type { Push } from '../servicos/push.js';
import { abrirVaga, avaliar, avisarDaRede, convidar, mandarMensagem, mudarBloqueio, mudarVaga, oferecer, type RecusaDaRede, responder, responderAvaliacao, resumoDoConvite } from '../servicos/rede-convites.js';
import { acessoARede, avaliacoesDaPessoa, buscarMusicos, listarConvites, listarVagas, mensagensDoConvite, minhaRede, perfilDoConvite, salvarPerfil, taxaDeQuemChama } from '../servicos/rede.js';
import { linkDoRepertorio } from './convidado.js';

const seguranca = [{ bearer: [] }];
const Param = z.object({ conviteId: z.uuid() });
const limite = (max: number, timeWindow = '1 minute') => ({ rateLimit: { max, timeWindow, keyGenerator: (req: FastifyRequest) => req.usuarioId ?? req.ip } });

const RECUSAS: Record<RecusaDaRede, [400 | 403 | 404 | 409, string]> = {
  sem_acesso: [403, 'A rede de músicos é só para maiores de 18 anos, com a data de nascimento informada.'],
  indisponivel: [409, 'Essa pessoa não está recebendo convites agora.'],
  nao_encontrado: [404, 'Convite ou encontro não encontrado.'],
  passou: [409, 'Essa data já passou.'],
  ja_convidou: [409, 'Você já convidou essa pessoa para essa data.'],
  muitos: [409, 'Você tem muitos convites esperando resposta. Espere alguém responder ou cancele um.'],
  nao_e_sua_vez: [409, 'Agora é a outra pessoa que responde.'],
  mudou: [409, 'O valor mudou enquanto você via. Confira de novo antes de aceitar.'],
  fechado: [409, 'Este convite já foi encerrado.'],
  espere: [409, 'Espere a pessoa responder antes de mandar mais mensagens.'],
  cedo: [409, 'Dá para avaliar só depois de tocarem juntos.'],
  prazo: [409, 'O prazo de 14 dias para avaliar acabou.'],
  sem_perfil: [409, 'Preencha o seu perfil na rede antes de se oferecer: é por ele que a pessoa conhece você.'],
  vaga_fechada: [409, 'Esta vaga já fechou.'],
  ja_se_ofereceu: [409, 'Você já tem um convite dessa pessoa para essa data. Veja em Convites.'],
  muitas_vagas: [409, 'Você tem muitas vagas abertas. Feche uma antes de abrir outra.'],
  cidade_invalida: [400, 'Escolha a cidade na lista.'],
  ja_avaliou: [409, 'Você já avaliou este convite.'],
};
const naoAchei = { erro: 'nao_encontrado', mensagem: 'Não encontrado.' };

/** Rede de músicos: perfil para quem quer ser achado, busca por perto e convite com cachê ou voluntário (ADR 0010). */
export const rotasRede: FastifyPluginAsyncZod<{ push?: Push; urlPublica: string; segredo: string }> = async (app, { push, urlPublica, segredo }) => {
  app.addHook('onRequest', app.exigirLogin);
  const como = <T>(req: FastifyRequest, fn: (tx: Transacao) => Promise<T>) => comContexto(app.banco, { usuarioId: req.usuarioId! }, fn);
  const recusar = (res: FastifyReply, r: RecusaDaRede) => res.code(RECUSAS[r][0]).send({ erro: r, mensagem: RECUSAS[r][1] });

  /** O convite com o que depende da igreja: a taxa para quem contrata e a página das músicas para quem vai tocar. */
  async function completo(req: FastifyRequest, id: string): Promise<ConviteRede | null> {
    const usuarioId = req.usuarioId!;
    const achado = await como(req, async (tx) => {
      const [c] = await listarConvites(tx, usuarioId, id);
      if (!c) return null;
      const { rows: [l] } = await tx.execute<{ igreja_id: string | null; culto_id: string | null }>(sql`select igreja_id, culto_id from rede_convites where id = ${id}`);
      return { c, igrejaId: l!.igreja_id, cultoId: l!.culto_id };
    });
    if (!achado) return null;
    const { c, igrejaId, cultoId } = achado;
    if (c.sentido === 'enviado' && c.valorCentavos !== null) {
      c.taxa = await comContexto(app.banco, { usuarioId, ...(igrejaId ? { igrejaId } : {}) }, (tx) => taxaDeQuemChama(tx, igrejaId, c.valorCentavos));
    }
    if (c.sentido === 'recebido' && c.situacao === 'aceito' && igrejaId && cultoId && new Date(c.quando).getTime() + 86_400_000 > Date.now()) {
      c.repertorioUrl = linkDoRepertorio(urlPublica, segredo, igrejaId, cultoId);
    }
    return c;
  }

  app.get('/cidades', {
    config: limite(120),
    schema: {
      summary: 'Achar uma cidade do Brasil pelo nome', description: 'Aceita a sigla do estado no fim: "bom jesus go". Até 10.',
      tags: ['rede'], operationId: 'buscarCidades', security: seguranca,
      querystring: z.object({ busca: z.string().trim().min(2).max(80) }), response: { 200: ListaCidades, 401: Erro },
    },
  }, async (req) => ({ itens: buscarCidades(req.query.busca) }));

  app.post('/cidades/perto', {
    config: limite(30),
    schema: {
      summary: 'A cidade mais perto de um lugar', description: 'O lugar vai no corpo para não ficar no registro do servidor. Nada é guardado.',
      tags: ['rede'], operationId: 'cidadeMaisPerto', security: seguranca, body: Posicao, response: { 200: Cidade, 401: Erro },
    },
  }, async (req) => cidadeMaisPerto(req.body));

  app.get('/rede/eu', {
    schema: {
      summary: 'Meu perfil na rede de músicos e se posso usar', tags: ['rede'], operationId: 'verMinhaRede', security: seguranca,
      response: { 200: MinhaRede, 401: Erro },
    },
  }, async (req) => como(req, (tx) => minhaRede(tx, req.usuarioId!)));

  app.put('/rede/idade', {
    config: limite(10),
    schema: {
      summary: 'Dizer quando nasci, para usar a rede', description: 'A rede é só para maiores de 18 anos. A data só pode ser dita uma vez e não aparece para ninguém.',
      tags: ['rede'], operationId: 'informarIdadeNaRede', security: seguranca, body: InformarNascimento, response: { 200: MinhaRede, 400: Erro, 401: Erro, 409: Erro },
    },
  }, async (req, res) => {
    if (!nascimentoPossivel(req.body.nascimento)) return res.code(400).send({ erro: 'data_invalida', mensagem: 'Confira a data de nascimento.' });
    if (!await informarNascimento(app.banco, req.usuarioId!, req.body.nascimento)) {
      return res.code(409).send({ erro: 'ja_informado', mensagem: 'A sua data de nascimento já foi informada.' });
    }
    return como(req, (tx) => minhaRede(tx, req.usuarioId!));
  });

  app.put('/rede/eu', {
    config: limite(20),
    schema: {
      summary: 'Salvar meu perfil na rede',
      description: 'Só aparece na busca com visivel=true. Quem busca não vê contato, sobrenome nem lugar, só a cidade e uma faixa de distância.',
      tags: ['rede'], operationId: 'salvarMinhaRede', security: seguranca, body: SalvarPerfilRede, response: { 200: MinhaRede, 400: Erro, 401: Erro, 403: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, async (tx) => {
      if (await acessoARede(tx) !== 'liberado') return 'sem_acesso' as const;
      return await salvarPerfil(tx, req.usuarioId!, req.body) ? minhaRede(tx, req.usuarioId!) : null;
    });
    if (r === 'sem_acesso') return recusar(res, r);
    return r ?? res.code(400).send({ erro: 'cidade_invalida', mensagem: 'Escolha a cidade na lista.' });
  });

  app.post('/rede/buscar', {
    config: limite(40),
    schema: {
      summary: 'Músicos por perto',
      description: 'Do mais perto ao mais longe, 20 por vez. Só aparece quem se deixou achar e topa tocar a essa distância. A distância vem em faixas.',
      tags: ['rede'], operationId: 'buscarMusicosPerto', security: seguranca, body: BuscarMusicos, response: { 200: ListaMusicosPerto, 400: Erro, 401: Erro, 403: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, async (tx) => (await acessoARede(tx) === 'liberado' ? buscarMusicos(tx, req.body) : 'sem_acesso' as const));
    if (r === 'sem_acesso') return recusar(res, r);
    return r ?? res.code(400).send({ erro: 'cidade_invalida', mensagem: 'Escolha a cidade na lista.' });
  });

  app.get('/rede/convites', {
    schema: {
      summary: 'Convites que mandei e recebi', description: 'Os próximos primeiro, depois os passados. Até 100. A taxa e o link do repertório vêm só ao abrir um convite.',
      tags: ['rede'], operationId: 'listarConvitesRede', security: seguranca, response: { 200: ListaConvitesRede, 401: Erro },
    },
  }, async (req) => ({ itens: await como(req, (tx) => listarConvites(tx, req.usuarioId!)) }));

  app.post('/rede/convites', {
    config: limite(20, '1 hour'),
    schema: {
      summary: 'Convidar um músico da rede para tocar',
      description: 'Com `culto` (só a liderança da igreja), a data e o local vêm do encontro, e quem aceita entra na escala como convidado confirmado. '
        + 'O cachê é pago direto entre as pessoas: o app não cobra nem guarda dinheiro.',
      tags: ['rede'], operationId: 'convidarMusico', security: seguranca, body: CriarConviteRede,
      response: { 201: ConviteRede, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const { culto } = req.body;
    if (culto && !await exigirIgreja(app.banco, req, res, culto.igrejaId, PAPEIS_GESTAO)) return;
    const r = await comContexto(app.banco, { usuarioId: req.usuarioId!, ...(culto ? { igrejaId: culto.igrejaId } : {}) }, (tx) => convidar(tx, req.usuarioId!, req.body));
    if (typeof r === 'string') return recusar(res, r);
    const c = (await completo(req, r.id))!;
    avisarDaRede(app, push, [{ conviteId: r.id, usuarioId: r.avisar }], c.igreja ? `Convite para tocar: ${c.igreja}` : 'Convite para tocar', resumoDoConvite(c));
    return res.code(201).send(c);
  });

  app.get('/rede/convites/:conviteId', {
    schema: {
      summary: 'Um convite e a conversa dele', description: 'Só para as duas pessoas. As últimas 200 mensagens.',
      tags: ['rede'], operationId: 'verConviteRede', security: seguranca, params: Param, response: { 200: ConviteAberto, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const convite = await completo(req, req.params.conviteId);
    if (!convite) return res.code(404).send(naoAchei);
    return { convite, ...await como(req, async (tx) => ({
      mensagens: await mensagensDoConvite(tx, req.usuarioId!, convite.id), perfil: convite.sentido === 'enviado' ? await perfilDoConvite(tx, convite.id) : null,
    })) };
  });

  app.post('/rede/convites/:conviteId/resposta', {
    config: limite(30),
    schema: {
      summary: 'Aceitar, recusar, propor outro valor ou cancelar um convite',
      description: 'Quem propõe um valor passa a vez para a outra pessoa. Para aceitar, mande o valor que você viu. Depois do aceite, os dois veem o WhatsApp um do outro, se houver.',
      tags: ['rede'], operationId: 'responderConviteRede', security: seguranca, params: Param, body: ResponderConviteRede,
      response: { 200: ConviteRede, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, (tx) => responder(tx, req.usuarioId!, req.params.conviteId, req.body));
    if (typeof r === 'string') return recusar(res, r);
    const c = (await completo(req, r.id))!;
    const titulo = { aceitar: '✅ Convite aceito', recusar: 'Convite recusado', propor: 'Propuseram outro valor', cancelar: '⚠️ Convite cancelado' }[req.body.acao];
    avisarDaRede(app, push, [{ conviteId: r.id, usuarioId: r.avisar }], titulo, resumoDoConvite(c));
    avisarDaRede(app, push, r.dispensados ?? [], 'A vaga foi preenchida', resumoDoConvite({ ...c, valorCentavos: null }).split(' · ').slice(0, 2).join(' · '));
    return c;
  });

  app.post('/rede/convites/:conviteId/mensagens', {
    config: limite(30),
    schema: {
      summary: 'Escrever na conversa do convite', description: 'Enquanto o convite está em aberto ou foi aceito, até 7 dias depois da data. Antes da primeira resposta, até 3 mensagens.',
      tags: ['rede'], operationId: 'mandarMensagemRede', security: seguranca, params: Param, body: MandarMensagemRede,
      response: { 201: z.object({ mensagens: z.array(MensagemRede) }), 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, async (tx) => {
      const [c] = await listarConvites(tx, req.usuarioId!, req.params.conviteId);
      if (!c) return 'nao_encontrado' as const;
      const m = await mandarMensagem(tx, req.usuarioId!, c, req.body.texto);
      return typeof m === 'string' ? m : { ...m, c, mensagens: await mensagensDoConvite(tx, req.usuarioId!, c.id) };
    });
    if (typeof r === 'string') return recusar(res, r);
    if (r.avisar) avisarDaRede(app, push, [{ conviteId: r.c.id, usuarioId: r.c.outro.usuarioId }], 'Mensagem sobre o convite', resumoDoConvite(r.c));
    return res.code(201).send({ mensagens: r.mensagens });
  });

  const ParamVaga = z.object({ vagaId: z.uuid() });
  const umaVaga = (req: FastifyRequest, id: string) => como(req, async (tx) => {
    const vaga = (await listarVagas(tx, req.usuarioId!, { id }))!.itens[0];
    return vaga ? { vaga, ofertas: vaga.minha ? await listarConvites(tx, req.usuarioId!, undefined, id) : [] } : null;
  });

  app.get('/rede/vagas', {
    schema: { summary: 'Vagas que eu abri', description: 'As próximas primeiro. Até 20.', tags: ['rede'], operationId: 'listarMinhasVagas', security: seguranca, response: { 200: ListaVagasRede, 401: Erro } },
  }, async (req) => (await como(req, (tx) => listarVagas(tx, req.usuarioId!, { minhas: true })))!);

  app.post('/rede/vagas/buscar', {
    config: limite(40),
    schema: {
      summary: 'Vagas abertas por perto', description: 'Quem precisa de músico, da data mais próxima à mais longe, 20 por vez. Mostra a cidade, não o endereço.',
      tags: ['rede'], operationId: 'buscarVagas', security: seguranca, body: BuscarVagas, response: { 200: ListaVagasRede, 400: Erro, 401: Erro, 403: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, async (tx) => (await acessoARede(tx) === 'liberado' ? listarVagas(tx, req.usuarioId!, req.body) : 'sem_acesso' as const));
    return typeof r === 'string' ? recusar(res, r) : r ?? recusar(res, 'cidade_invalida');
  });

  app.post('/rede/vagas', {
    config: limite(10, '1 hour'),
    schema: {
      summary: 'Abrir uma vaga: "preciso de um baterista domingo"',
      description: 'Avisa até 40 músicos por perto que tocam o instrumento, topam ir até lá e aceitam o valor. Com `culto` (só a liderança), a data e o local vêm do encontro.',
      tags: ['rede'], operationId: 'abrirVaga', security: seguranca, body: AbrirVaga, response: { 201: VagaCriada, 400: Erro, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const { culto } = req.body;
    if (culto && !await exigirIgreja(app.banco, req, res, culto.igrejaId, PAPEIS_GESTAO)) return;
    const r = await comContexto(app.banco, { usuarioId: req.usuarioId!, ...(culto ? { igrejaId: culto.igrejaId } : {}) }, (tx) => abrirVaga(tx, req.usuarioId!, req.body));
    if (typeof r === 'string') return recusar(res, r);
    const { vaga } = (await umaVaga(req, r.id))!;
    void push?.avisar(r.avisar, { titulo: `Vaga em ${nomeDaCidade(vaga.cidade)}`, corpo: resumoDoConvite(vaga), url: `/rede/vaga/${r.id}`, etiqueta: `rede-${r.id}` })
      .catch((erro: unknown) => app.log.warn({ err: erro }, 'push da vaga não saiu'));
    return res.code(201).send({ vaga, avisados: r.avisar.length });
  });

  app.get('/rede/vagas/:vagaId', {
    schema: {
      summary: 'Uma vaga', description: 'Quem abriu vê também quem se ofereceu. Fechada, só aparece para quem abriu ou se ofereceu.',
      tags: ['rede'], operationId: 'verVaga', security: seguranca, params: ParamVaga, response: { 200: VagaRedeAberta, 401: Erro, 404: Erro },
    },
  }, async (req, res) => await umaVaga(req, req.params.vagaId) ?? res.code(404).send(naoAchei));

  app.put('/rede/vagas/:vagaId', {
    config: limite(20),
    schema: {
      summary: 'Fechar ou reabrir a minha vaga', description: 'Fechar dispensa quem esperava resposta. Reabrir não avisa ninguém de novo.',
      tags: ['rede'], operationId: 'mudarVaga', security: seguranca, params: ParamVaga, body: MudarVaga, response: { 200: VagaRedeAberta, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, (tx) => mudarVaga(tx, req.usuarioId!, req.params.vagaId, req.body.aberta));
    if (typeof r === 'string') return recusar(res, r);
    avisarDaRede(app, push, r, 'A vaga foi fechada', 'Toque para ver qual.');
    return (await umaVaga(req, req.params.vagaId))!;
  });

  app.post('/rede/vagas/:vagaId/ofertas', {
    config: limite(20, '1 hour'),
    schema: {
      summary: 'Quero tocar: me oferecer para a vaga',
      description: 'Vira um convite com a vez de quem abriu, com o valor que eu peço (nulo = voluntário). A partir daí é igual a qualquer convite. Precisa do perfil na rede.',
      tags: ['rede'], operationId: 'oferecerNaVaga', security: seguranca, params: ParamVaga, body: OferecerNaVaga,
      response: { 201: ConviteRede, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, (tx) => oferecer(tx, req.params.vagaId, req.body.valorCentavos, req.body.texto));
    if (typeof r === 'string') return recusar(res, r);
    const c = (await completo(req, r.id))!;
    avisarDaRede(app, push, [{ conviteId: r.id, usuarioId: r.avisar }], 'Um músico se ofereceu para a sua vaga', resumoDoConvite(c));
    return res.code(201).send(c);
  });

  app.post('/rede/convites/:conviteId/avaliacao', {
    config: limite(20),
    schema: {
      summary: 'Avaliar como foi tocar juntos',
      description: 'As duas pessoas avaliam, uma vez cada, de 2 horas a 14 dias depois do horário. Uma só lê a da outra quando as duas avaliaram ou o prazo acabou. '
        + 'A média aparece para todos a partir de 3 pessoas.',
      tags: ['rede'], operationId: 'avaliarNaRede', security: seguranca, params: Param, body: AvaliarNaRede,
      response: { 201: ConviteRede, 401: Erro, 403: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, (tx) => avaliar(tx, req.params.conviteId, req.body.nota, req.body.texto));
    if (r !== 'ok') return recusar(res, r);
    const c = (await completo(req, req.params.conviteId))!;
    const { rows: [b] } = await como(req, (tx) => tx.execute<{ bloqueio: boolean }>(sql`select mgb_rede_bloqueio_com(${c.outro.usuarioId}) as bloqueio`));
    // Quem ainda não avaliou fica sabendo que falta a sua, sem saber a nota.
    if (!b!.bloqueio) {
      avisarDaRede(app, push, [{ conviteId: c.id, usuarioId: c.outro.usuarioId }], c.avaliacao?.dela ? 'As avaliações já aparecem' : 'Avaliaram como foi. Falta a sua', resumoDoConvite(c));
    }
    return res.code(201).send(c);
  });

  app.post('/rede/convites/:conviteId/avaliacao/resposta', {
    config: limite(20),
    schema: {
      summary: 'Responder à avaliação que recebi', description: 'Uma vez, depois que ela aparece. A resposta fica junto da avaliação.',
      tags: ['rede'], operationId: 'responderAvaliacaoRede', security: seguranca, params: Param, body: ResponderAvaliacaoRede,
      response: { 200: ConviteRede, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const r = await como(req, (tx) => responderAvaliacao(tx, req.params.conviteId, req.body.texto));
    return r === 'ok' ? (await completo(req, req.params.conviteId))! : recusar(res, r);
  });

  app.get('/rede/pessoas/:usuarioId/avaliacoes', {
    schema: {
      summary: 'O que disseram de uma pessoa da rede',
      description: 'A própria pessoa lê tudo o que recebeu. Quem lidera uma igreja lê o que disseram de um músico que está na busca. Até 30, as mais novas primeiro.',
      tags: ['rede'], operationId: 'verAvaliacoesRede', security: seguranca, params: z.object({ usuarioId: z.uuid() }),
      response: { 200: AvaliacoesDaPessoa, 401: Erro, 403: Erro },
    },
  }, async (req, res) => await como(req, (tx) => avaliacoesDaPessoa(tx, req.params.usuarioId))
    ?? res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem lidera uma igreja lê as avaliações de um músico da busca.' }));

  app.get('/rede/bloqueios', {
    schema: { summary: 'Quem eu bloqueei na rede', tags: ['rede'], operationId: 'listarBloqueiosRede', security: seguranca, response: { 200: ListaBloqueados, 401: Erro } },
  }, async (req) => como(req, async (tx) => {
    const { rows } = await tx.execute<{ usuario_id: string; nome: string }>(sql`select * from mgb_rede_meus_bloqueados()`);
    return { itens: rows.map((b) => ({ usuarioId: b.usuario_id, nome: b.nome.split(' ')[0]! })) };
  }));

  app.put('/rede/bloqueios', {
    config: limite(30),
    schema: {
      summary: 'Bloquear ou desbloquear uma pessoa na rede',
      description: 'Um deixa de ver o outro na busca, e os convites que ainda iam acontecer entre os dois são cancelados. A pessoa não é avisada do bloqueio.',
      tags: ['rede'], operationId: 'mudarBloqueioRede', security: seguranca, body: MudarBloqueio, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { usuarioId: outro, bloqueado } = req.body;
    if (outro === req.usuarioId) return res.code(404).send(naoAchei);
    const cancelados = await como(req, async (tx) => {
      const { rows: [u] } = await tx.execute<{ existe: boolean }>(sql`select mgb_rede_existe(${outro}) as existe`);
      return u!.existe ? mudarBloqueio(tx, req.usuarioId!, outro, bloqueado) : null;
    });
    if (!cancelados) return res.code(404).send(naoAchei);
    avisarDaRede(app, push, cancelados.map((conviteId) => ({ conviteId, usuarioId: outro })), '⚠️ Convite cancelado', 'Toque para ver qual.');
    return res.code(204).send(null);
  });

  app.post('/rede/denuncias', {
    config: limite(10, '1 hour'),
    schema: {
      summary: 'Denunciar uma pessoa da rede',
      description: 'Vai para quem mantém o app, com o perfil e, se vier o convite, as últimas mensagens dele. A pessoa não sabe quem denunciou.',
      tags: ['rede'], operationId: 'denunciarNaRede', security: seguranca, body: DenunciarNaRede, response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const b = req.body;
    const { rows: [r] } = await como(req, (tx) => tx.execute<{ revisores: string[] | null }>(
      b.vagaId ? sql`select mgb_rede_denunciar_vaga(${b.vagaId}, ${b.motivo}, ${b.texto})::text[] as revisores`
        : sql`select mgb_rede_denunciar(${b.usuarioId}, ${b.conviteId ?? null}::uuid, ${b.motivo}, ${b.texto})::text[] as revisores`));
    if (!r?.revisores) return res.code(404).send(naoAchei);
    void push?.avisar(r.revisores, { titulo: 'Denúncia na rede de músicos', corpo: 'Toque para ver e decidir.', url: '/revisao', etiqueta: 'denuncias-rede' })
      .catch((erro: unknown) => app.log.warn({ err: erro }, 'push da denúncia da rede não saiu'));
    return res.code(204).send(null);
  });

  app.get('/rede/denuncias', {
    schema: {
      summary: 'Denúncias da rede (revisor)', description: 'As que esperam decisão e as contas suspensas, para poder voltar atrás.',
      tags: ['rede'], operationId: 'listarDenunciasRede', security: seguranca, response: { 200: ListaDenunciasRede, 401: Erro, 403: Erro },
    },
  }, async (req, res) => {
    const { rows: [r] } = await como(req, (tx) => tx.execute<{ fila: ListaDenunciasRede['itens'] | null }>(sql`select mgb_rede_fila() as fila`));
    return r?.fila ? { itens: r.fila } : res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só para quem cuida do app.' });
  });

  app.post('/rede/denuncias/:denunciaId/decisao', {
    schema: {
      summary: 'Suspender a conta na rede ou encerrar a denúncia (revisor)',
      description: 'Suspender tira da busca e cancela os convites em aberto. Com suspender=false, a denúncia fecha e a conta suspensa volta.',
      tags: ['rede'], operationId: 'decidirDenunciaRede', security: seguranca, params: z.object({ denunciaId: z.uuid() }), body: DecidirDenunciaRede,
      response: { 204: z.null(), 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { rows: [r] } = await como(req, (tx) => tx.execute<{ ok: boolean }>(sql`select mgb_rede_decidir(${req.params.denunciaId}, ${req.body.suspender}) as ok`));
    return r?.ok ? res.code(204).send(null) : res.code(404).send(naoAchei);
  });
};
