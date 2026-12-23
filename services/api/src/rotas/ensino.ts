import { Aquecimento, AulaAberta, CompassoBatida, InstrumentoBatida, VerBatidas, AvisarErroNaAula, AvisosDeAulas, CantarEmVozes, CriarNivelamento, EnviarResultado, Dicionario, TreinoDeDedilhado, RodadaInversoes, RodadaLigar, RodadaNumeros, RodadaPalavras, RodadaDecorar, Erro, EscalaDoTom, EvolucaoDosTreinos, InstrumentoEscala, ListaParesDeAcordes, RegistrarTrocas, TrocasFeitas, ListaConquistas, InstrumentoEnsino, ListaTrilhas, LembretePratica, MetaPratica, MeuAvisoDaAula, MusicaDoTreinoRapido, NivelOuvido, Nivelamento, nivelDaProva, OuvidoFeito, Progresso, ProgressoAula, ProvaNivelamento, QualidadeNotas, RegistrarOuvido, RegistrarPraticaLivre, ResolverAvisoDaAula, RodadaOuvido, RodadaPuxar, RodadaCompasso, RodadaCifra, RodadaLeitura, RodadaEco, RodadaFrases, RodadaIntervalos, RodadaTom, RodadaTonica, TreinoDePulso, TreinosRapidos, RodadaRitmo, TeoriaEmGraus, TipoEscala, TomEscolhido, TreinoDoDia, VozDoAquecimento, Mes, MesDePratica, DiaDePratica, RevisaoRapida, AnotacaoAula, Caderno, SalvarAnotacao, PontosDaPratica } from '@mgb/contratos';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { ListaSolos, Solo } from '@mgb/contratos';
import { z } from 'zod';
import { provasDe } from '../conteudo/prova.js';
import { buscarAula, nivelSugerido, TRILHAS } from '../conteudo/trilhas.js';
import { avisarErroNaAula, avisosDeAulas, meuAvisoDaAula, resolverAvisoDaAula } from '../servicos/avisos-aula.js';
import { abrirAula, buscarProgresso, registrarResultado, salvarNivelamento } from '../servicos/ensino.js';
import { teoriaEmGraus } from '../servicos/graus.js';
import { rodadaDeOuvido } from '../servicos/ouvido.js';
import { verDedilhado } from '../servicos/dedilhado.js';
import { rodadaDeInversoes } from '../servicos/inversoes.js';
import { rodadaDeLigar } from '../servicos/ligar-acordes.js';
import { registrarTrocas, verTrocas } from '../servicos/trocas-acordes.js';
import { verBatidas } from '../servicos/batidas.js';
import { verEscala } from '../servicos/escalas.js';
import { evolucaoDosTreinos, registrarPraticaLivre, treinosRapidos } from '../servicos/pratica-livre.js';
import { diaLocal } from '../conteudo/dia.js';
import { revisaoRapida } from '../servicos/revisao-rapida.js';
import { anotarNaAula, verCaderno } from '../servicos/caderno.js';
import { diaDePratica } from '../servicos/dia-de-pratica.js';
import { mesDePratica } from '../servicos/mes-de-pratica.js';
import { pontosDaPratica } from '../servicos/pontos-da-pratica.js';
import { qualidadeDasNotas } from '../servicos/qualidade-notas.js';
import { rodadaDeFrases } from '../servicos/frases.js';
import { rodadaDeIntervalos } from '../servicos/intervalos.js';
import { rodadaDeTom } from '../servicos/mudar-tom.js';
import { rodadaDeCifra } from '../servicos/tirar-cifra.js';
import { rodadaDeDecorar } from '../servicos/decorar.js';
import { rodadaDeNumeros } from '../servicos/numeros.js';
import { rodadaDePalavras } from '../servicos/palavras.js';
import { rodadaDeTonica } from '../servicos/tonica.js';
import { rodadaDeLeitura } from '../servicos/leitura.js';
import { verAquecimento } from '../servicos/aquecimento.js';
import { DICIONARIO } from '../conteudo/dicionario.js';
import { buscarSolo, RESUMOS_DOS_SOLOS } from '../conteudo/solos.js';
import { verPulso } from '../servicos/pulso.js';
import { rodadaDePuxar } from '../servicos/puxar.js';
import { rodadaDeCompasso } from '../servicos/qual-compasso.js';
import { rodadaDeEco, rodadaDeRitmo } from '../servicos/ritmo.js';
import { conquistasDaPessoa, definirLembrete, definirMeta, treinoDoDia } from '../servicos/treino-do-dia.js';
import { cantarEmVozes } from '../servicos/vozes.js';

const seguranca = [{ bearer: [] }];
const ParamAula = z.object({ aulaId: z.string().regex(/^[a-z]+-\d+-\d+$/) });

export const rotasEnsino: FastifyPluginAsyncZod = async (app) => {
  // Conteúdo é aberto: quem ainda não entrou pode ver as trilhas e fazer a primeira aula.
  app.get('/trilhas', {
    schema: {
      summary: 'Trilhas de ensino com módulos e aulas', tags: ['ensino'], operationId: 'listarTrilhas',
      response: { 200: ListaTrilhas },
    },
  }, async () => ({ itens: TRILHAS }));

  app.get('/dicionario', {
    schema: {
      summary: 'O dicionário do músico',
      description: 'As palavras que as aulas e a banda usam, em português simples, com um exemplo para ouvir quando ajuda e as aulas em que cada uma aparece. Aberto, como as aulas.',
      tags: ['ensino'], operationId: 'verDicionario', response: { 200: Dicionario },
    },
  }, async () => ({ itens: DICIONARIO }));

  app.get('/solos', {
    schema: {
      summary: 'Solos para ver, ouvir e tocar',
      description: 'Melodias de domínio público e estudos nossos, com arranjo próprio. Aberto, como as aulas.',
      tags: ['ensino'], operationId: 'listarSolos', response: { 200: ListaSolos },
    },
  }, async () => ({ itens: RESUMOS_DOS_SOLOS }));

  app.get('/solos/:soloId', {
    schema: {
      summary: 'Um solo nota por nota',
      description: 'Corda, casa, dedo e técnica de cada nota, com os acordes da base. O som é feito no aparelho.',
      tags: ['ensino'], operationId: 'verSolo', params: z.object({ soloId: z.string().regex(/^[a-z-]{1,40}$/) }), response: { 200: Solo, 404: Erro },
    },
  }, async (req, res) => buscarSolo(req.params.soloId) ?? res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Solo não encontrado.' }));

  app.get('/aulas/:aulaId', {
    schema: {
      summary: 'Uma aula, com teoria e exercícios',
      description: 'Traz também o treino rápido que firma o que a aula ensina, quando algum ajuda.',
      tags: ['ensino'], operationId: 'buscarAula',
      params: ParamAula, response: { 200: AulaAberta, 404: Erro },
    },
  }, async (req, res) => {
    const aula = abrirAula(req.params.aulaId);
    if (!aula) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    return aula;
  });

  app.get('/nivelamentos/prova/:instrumento', {
    schema: {
      summary: 'A prova tocada do nivelamento',
      description: 'Um exercício por degrau. Passar no do nível 1 mostra que a pessoa já está no 2; no do nível 2, que já está no 3.',
      tags: ['ensino'], operationId: 'verProvaNivelamento',
      params: z.object({ instrumento: InstrumentoEnsino }), response: { 200: ProvaNivelamento, 400: Erro },
    },
  }, async (req) => ({ instrumento: req.params.instrumento, provas: provasDe(req.params.instrumento) }));

  await app.register(rotasEnsinoLogado);
};

const rotasEnsinoLogado: FastifyPluginAsyncZod = async (logado) => {
  logado.addHook('onRequest', logado.exigirLogin);

  logado.get('/progresso', {
    schema: {
      summary: 'Meu progresso nas aulas e meu nível por instrumento', tags: ['ensino'],
      operationId: 'meuProgresso', security: seguranca, response: { 200: Progresso, 401: Erro },
    },
  }, async (req) => buscarProgresso(logado.banco, req.usuarioId!));

  logado.post('/aulas/:aulaId/resultado', {
    schema: {
      summary: 'Registra a nota de uma aula feita no app',
      description: 'Guarda a melhor nota. Com 70 ou mais, a aula fica concluída. Com `soRevisao`, a nota é de um exercício da revisão rápida: marca a próxima revisão sem mexer na melhor nota, e só vale para aula já concluída.',
      tags: ['ensino'], operationId: 'registrarResultado', security: seguranca,
      params: ParamAula, body: EnviarResultado, response: { 200: ProgressoAula, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    if (!buscarAula(req.params.aulaId)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    const progresso = await registrarResultado(logado.banco, req.usuarioId!, req.params.aulaId, req.body);
    return progresso ?? res.code(409).send({ erro: 'aula_nao_concluida', mensagem: 'Conclua a aula antes de rever só um exercício dela.' });
  });

  logado.post('/aulas/:aulaId/aviso', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      summary: 'Avisa que algo numa aula parece errado',
      description: 'Quem revisa o conteúdo lê o texto, sem saber de quem é. Um aviso aberto por aula.',
      tags: ['ensino'], operationId: 'avisarErroNaAula', security: seguranca,
      params: ParamAula, body: AvisarErroNaAula, response: { 201: MeuAvisoDaAula, 400: Erro, 401: Erro, 404: Erro, 409: Erro },
    },
  }, async (req, res) => {
    const { aulaId } = req.params;
    if (!buscarAula(aulaId)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    if (!await avisarErroNaAula(logado.banco, req.usuarioId!, aulaId, req.body.texto)) {
      return res.code(409).send({ erro: 'ja_avisou', mensagem: 'Você já avisou sobre esta aula. Assim que alguém revisar, dá para mandar outro.' });
    }
    return res.code(201).send(await meuAvisoDaAula(logado.banco, req.usuarioId!, aulaId));
  });

  logado.get('/aulas/:aulaId/aviso', {
    schema: {
      summary: 'O meu último aviso sobre uma aula, com a resposta', tags: ['ensino'], operationId: 'verMeuAvisoDaAula', security: seguranca,
      params: ParamAula, response: { 200: MeuAvisoDaAula, 401: Erro },
    },
  }, async (req) => meuAvisoDaAula(logado.banco, req.usuarioId!, req.params.aulaId));

  logado.post('/nivelamentos', {
    schema: {
      summary: 'Nivelamento curto: sugere o nível e o módulo de entrada',
      description: 'O nível sai das três perguntas. Se a prova tocada vier junto, ela vale mais do que as respostas.', tags: ['ensino'],
      operationId: 'criarNivelamento', security: seguranca,
      body: CriarNivelamento, response: { 201: Nivelamento, 401: Erro },
    },
  }, async (req, res) => {
    const { instrumento, ...respostas } = req.body;
    const { prova = [], ...perguntas } = respostas;
    const trilha = TRILHAS.find((t) => t.instrumento === instrumento)!;
    const nivel = Math.min(nivelDaProva(nivelSugerido(perguntas), prova), trilha.modulos.length);
    await salvarNivelamento(logado.banco, req.usuarioId!, instrumento, respostas, nivel);
    return res.code(201).send({ instrumento, nivel, moduloInicial: trilha.modulos[nivel - 1]!.id });
  });

  logado.get('/treino-do-dia', {
    schema: {
      summary: 'O meu treino de hoje',
      description: 'Revisões no prazo, a próxima aula e as músicas do próximo culto em que estou escalado, até encher a meta. '
        + 'Na véspera e no dia do culto, `passar` convida a tocar o repertório inteiro em sequência. O que já fiz hoje vem marcado. Só a própria pessoa vê.',
      tags: ['ensino'], operationId: 'verTreinoDoDia', security: seguranca, response: { 200: TreinoDoDia, 401: Erro },
    },
  }, async (req) => treinoDoDia(logado.banco, req.usuarioId!));

  logado.get('/praticas/mes', {
    schema: {
      summary: 'Meu mês de prática, dia por dia',
      description: 'Minutos de cada dia com prática, quanto foi de aula, de música e de treino rápido, e o mês anterior para comparar (no mês em curso, só até o mesmo dia). Sem `mes`, o de agora em Brasília. Só eu vejo.',
      tags: ['ensino'], operationId: 'verMesDePratica', security: seguranca,
      querystring: z.object({ mes: Mes.optional() }), response: { 200: MesDePratica, 400: Erro, 401: Erro },
    },
  }, async (req) => {
    const hoje = diaLocal(new Date());
    return mesDePratica(logado.banco, req.usuarioId!, req.query.mes ?? hoje.slice(0, 7), hoje);
  });

  logado.get('/praticas/pontos', {
    schema: {
      summary: 'O que mais me escapa',
      description: 'A nota média no tempo, nas notas, nos acordes e no canto, por instrumento, nos últimos 30 dias e nos 30 anteriores. '
        + 'Vem dos exercícios de aulas e músicas; área com menos de cinco exercícios não aparece, e nota contestada não conta. A mais fraca vem primeiro, com o treino rápido que ajuda. Só eu vejo.',
      tags: ['ensino'], operationId: 'verPontosDaPratica', security: seguranca, response: { 200: PontosDaPratica, 401: Erro },
    },
  }, async (req) => pontosDaPratica(logado.banco, req.usuarioId!, diaLocal(new Date())));

  logado.get('/revisao-rapida', {
    schema: {
      summary: 'Revisão rápida: um exercício de cada aula vencida',
      description: 'De três a cinco aulas concluídas que passaram do dia de rever, de um instrumento só, a mais antiga primeiro. Vazia com menos de três. Só eu vejo.',
      tags: ['ensino'], operationId: 'verRevisaoRapida', security: seguranca, response: { 200: RevisaoRapida, 401: Erro },
    },
  }, async (req) => revisaoRapida(logado.banco, req.usuarioId!));

  logado.get('/caderno', {
    schema: {
      summary: 'O meu caderno: as minhas anotações nas aulas',
      description: 'A mexida por último primeiro. Só quem escreveu vê. Nem a liderança tem acesso.',
      tags: ['ensino'], operationId: 'verCaderno', security: seguranca, response: { 200: Caderno, 401: Erro },
    },
  }, async (req) => verCaderno(logado.banco, req.usuarioId!));

  logado.put('/aulas/:aulaId/anotacao', {
    schema: {
      summary: 'Guarda a minha anotação na aula; texto vazio apaga',
      description: 'Uma por pessoa em cada aula. Só quem escreveu vê.',
      tags: ['ensino'], operationId: 'anotarNaAula', security: seguranca,
      params: ParamAula, body: SalvarAnotacao, response: { 200: AnotacaoAula, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const { aulaId } = req.params;
    if (!buscarAula(aulaId)) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Aula não encontrada.' });
    await anotarNaAula(logado.banco, req.usuarioId!, aulaId, req.body.texto);
    return { aulaId, texto: req.body.texto };
  });

  logado.get('/praticas/dia', {
    schema: {
      summary: 'O que pratiquei num dia',
      description: 'Aulas, músicas e treinos rápidos do dia, na ordem em que fiz, com a nota e os minutos. Só eu vejo.',
      tags: ['ensino'], operationId: 'verDiaDePratica', security: seguranca,
      querystring: z.object({ dia: z.iso.date() }), response: { 200: DiaDePratica, 400: Erro, 401: Erro },
    },
  }, async (req) => diaDePratica(logado.banco, req.usuarioId!, req.query.dia));

  logado.put('/meta-pratica', {
    schema: {
      summary: 'Muda a minha meta de prática por dia', tags: ['ensino'], operationId: 'definirMetaPratica', security: seguranca,
      body: MetaPratica, response: { 200: MetaPratica, 400: Erro, 401: Erro },
    },
  }, async (req) => definirMeta(logado.banco, req.usuarioId!, req.body));

  logado.put('/lembrete-pratica', {
    schema: {
      summary: 'Muda a hora do meu lembrete de treino no celular',
      description: 'Hora cheia de Brasília, das 6h às 22h; nula desliga. Só chega em aparelho com notificação ligada, uma vez por dia, a quem ainda não bateu a meta.',
      tags: ['ensino'], operationId: 'definirLembretePratica', security: seguranca,
      body: LembretePratica, response: { 200: LembretePratica, 400: Erro, 401: Erro },
    },
  }, async (req) => definirLembrete(logado.banco, req.usuarioId!, req.body));

  logado.get('/conquistas', {
    schema: {
      summary: 'As minhas conquistas no ensino e quanto falta para cada uma', tags: ['ensino'], operationId: 'minhasConquistas',
      security: seguranca, response: { 200: ListaConquistas, 401: Erro },
    },
  }, async (req) => ({ itens: await conquistasDaPessoa(logado.banco, req.usuarioId!) }));

  logado.get('/ouvido/rodada', {
    schema: {
      summary: 'Uma rodada de treino de ouvido',
      description: 'Oito perguntas com os acordes das músicas dos cultos recentes e próximos das minhas igrejas, no tom do culto; sem elas, em tons comuns. '
        + 'As notas vão como números MIDI e a letra nunca vai. Sem nível, vale o que as minhas últimas notas pedem: duas boas seguidas sobem, duas ruins descem. A mesma semente dá a mesma rodada enquanto o repertório e o nível não mudam.',
      tags: ['ensino'], operationId: 'verRodadaOuvido', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaOuvido, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeOuvido(logado.banco, req.usuarioId!, req.query));

  logado.post('/ouvido/resultados', {
    schema: {
      summary: 'Guarda uma rodada de ouvido terminada',
      description: 'Conta os minutos e o dia na minha prática. Não muda nível nem progresso de aula.',
      tags: ['ensino'], operationId: 'registrarOuvido', security: seguranca,
      body: RegistrarOuvido, response: { 201: OuvidoFeito, 400: Erro, 401: Erro },
    },
  }, async (req, res) => res.code(201).send(await registrarPraticaLivre(logado.banco, req.usuarioId!, { ...req.body, tipo: 'ouvido' })));

  logado.get('/ritmo/rodada', {
    schema: {
      summary: 'Uma rodada de leitura de ritmo',
      description: 'Seis exercícios com figuras de ritmo: dois de ouvir e achar o que tocou, quatro de ler e tocar no tempo. As durações contam semicolcheias. '
        + 'Sem nível, vale o que as minhas últimas notas de ritmo pedem: duas boas seguidas sobem, duas ruins descem. A mesma semente e o mesmo nível dão a mesma rodada.',
      tags: ['ensino'], operationId: 'verRodadaRitmo', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaRitmo, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeRitmo(logado.banco, req.usuarioId!, req.query));

  logado.get('/eco/rodada', {
    schema: {
      summary: 'Uma rodada de ritmos para ouvir e repetir',
      description: 'Cinco ritmos de um ou dois compassos. O app conta, toca a chamada e a pessoa repete em seguida, no tempo. As durações contam semicolcheias. '
        + 'Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaEco', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaEco, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeEco(logado.banco, req.usuarioId!, req.query));

  logado.get('/pulso', {
    schema: {
      summary: 'O treino de segurar o tempo quando o metrônomo some',
      description: 'O clique toca, some por alguns compassos e volta. O andamento sai das músicas com BPM dos cultos recentes e próximos das minhas igrejas; sem elas, vêm três comuns. '
        + 'Sem nível, vale o que as minhas últimas notas pedem: duas boas seguidas sobem, duas ruins descem. Com `musicaId` (e o `cultoId`), começa por essa música.',
      tags: ['ensino'], operationId: 'verTreinoDePulso', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ nivel: z.coerce.number().pipe(NivelOuvido).optional() }), response: { 200: TreinoDePulso, 400: Erro, 401: Erro },
    },
  }, async (req) => verPulso(logado.banco, req.usuarioId!, req.query));

  logado.get('/puxar/rodada', {
    schema: {
      summary: 'Uma rodada de puxar a música no andamento certo',
      description: 'Quatro andamentos para começar de memória, das músicas com BPM dos cultos recentes e próximos; o que faltar vem de andamentos comuns. '
        + '`ouvir` diz se o andamento toca antes e `noMeio` é outro que toca entre ouvir e puxar. Sem nível, vale o que as minhas últimas notas pedem. Com `musicaId` (e o `cultoId`), começa por essa música.',
      tags: ['ensino'], operationId: 'verRodadaPuxar', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaPuxar, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDePuxar(logado.banco, req.usuarioId!, req.query));

  logado.get('/compasso/rodada', {
    schema: {
      summary: 'Uma rodada de dizer o compasso de ouvido',
      description: 'Seis trechos de quatro compassos para sintetizar no aparelho. Cada opção é o mesmo trecho noutro compasso, na mesma colcheia, para comparar depois da resposta. '
        + 'Sem nível, vale o que as minhas últimas notas pedem. A mesma semente e o mesmo nível dão a mesma rodada.',
      tags: ['ensino'], operationId: 'verRodadaCompasso', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaCompasso, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeCompasso(logado.banco, req.usuarioId!, req.query));

  logado.get('/palavras/rodada', {
    schema: {
      summary: 'Uma rodada de palavras de músico',
      description: 'Seis explicações do dicionário, com ___ no lugar da palavra, para dizer qual é. Até quatro vêm das aulas que já fiz; as outras são do que eu toco. '
        + 'Sem nível, vale o que as minhas últimas notas pedem. A mesma semente e o mesmo nível dão a mesma rodada enquanto eu não fizer aula nova.',
      tags: ['ensino'], operationId: 'verRodadaPalavras', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaPalavras, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDePalavras(logado.banco, req.usuarioId!, req.query));

  logado.get('/leitura/rodada', {
    schema: {
      summary: 'Uma rodada de leitura de notas na pauta',
      description: 'Seis exercícios: dois de dar o nome da nota e quatro de tocar quatro notas em ordem, sem tempo marcado. `passo` é o lugar na pauta (sete por oitava, Dó central 28). '
        + 'Sem nível, vale o que as minhas últimas notas de leitura pedem: duas boas seguidas sobem, duas ruins descem. A mesma semente e o mesmo nível dão a mesma rodada.',
      tags: ['ensino'], operationId: 'verRodadaLeitura', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaLeitura, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeLeitura(logado.banco, req.usuarioId!, req.query));

  logado.get('/frases/rodada', {
    schema: {
      summary: 'Uma rodada de frases para repetir de ouvido',
      description: 'Cinco frases curtas, sorteadas na escala de um tom. O app toca a frase, dá a primeira nota e a pessoa toca de volta no teclado ou no instrumento. '
        + 'Notas são números MIDI. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaFrases', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaFrases, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeFrases(logado.banco, req.usuarioId!, req.query));

  logado.get('/intervalos/rodada', {
    schema: {
      summary: 'Uma rodada de ouvir a distância entre duas notas',
      description: 'Oito perguntas. O app toca `base` e a outra nota, que fica `semitons` acima (`sobe`), abaixo (`desce`) ou soa junto, acima dela (`juntas`). '
        + 'Notas são números MIDI. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaIntervalos', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaIntervalos, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeIntervalos(logado.banco, req.usuarioId!, req.query));

  logado.get('/tonica/rodada', {
    schema: {
      summary: 'Uma rodada de achar o tom de quem começou a cantar',
      description: 'Seis melodias curtas, cada uma num tom só. `tonica` é a nota que dá nome ao tom, de 0 (Dó) a 11 (Si). '
        + 'No fácil a frase descansa na tônica; no normal ela pode parar noutra nota; no difícil aparecem tons menores e `perguntaModo` pede maior ou menor. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaTonica', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaTonica, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeTonica(logado.banco, req.usuarioId!, req.query));

  logado.get('/decorar/rodada', {
    schema: {
      summary: 'Uma rodada de decorar os acordes de uma música',
      description: 'Até quatro trechos de uma só música com cifra dos cultos recentes e próximos, no tom do culto, na ordem dela. Sequência repetida vem uma vez, com quantas `vezes` toca. '
        + '`dados` são os lugares que continuam à mostra e `olharAntes` diz se a pessoa vê os acordes antes. A letra nunca vai. Sem música com cifra, vêm caminhos comuns. '
        + 'Com `musicaId` (e o `cultoId`, para o tom dele), a rodada é dessa música. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaDecorar', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaDecorar, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeDecorar(logado.banco, req.usuarioId!, req.query));

  logado.get('/numeros/rodada', {
    schema: {
      summary: 'Uma rodada de cantar pelo número da nota',
      description: 'Quatro frases curtas para cantar lendo os números do tom, ouvindo antes só o acorde da casa (`casa`). O 7 fica logo abaixo do 1. '
        + 'Os tons vêm das músicas dos cultos recentes e próximos que cabem na voz; as frases são do treino, nunca da música. Com a voz medida (`medida`), as notas já estão na minha extensão. '
        + 'Sem nível, vale o que as minhas últimas notas pedem. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verRodadaNumeros', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaNumeros, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeNumeros(logado.banco, req.usuarioId!, req.query));

  logado.get('/cifra/rodada', {
    schema: {
      summary: 'Uma rodada de tirar a cifra de ouvido',
      description: 'Trechos de quatro acordes (seis no difícil) para escrever um por um. `certos` aponta para `opcoes`, na ordem em que tocam. '
        + 'Os tons vêm das músicas dos cultos recentes e próximos; os caminhos são sequências comuns, não a cifra da música. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaCifra', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaCifra, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeCifra(logado.banco, req.usuarioId!, req.query));

  logado.get('/tom/rodada', {
    schema: {
      summary: 'Uma rodada de mudar de tom de cabeça',
      description: 'Oito perguntas. `mudar`: a cifra está em `de` e o culto é em `para`. `soar` e `casa` são de capotraste e só vêm para quem toca violão ou guitarra, ou não disse o que toca. '
        + 'Até três usam acordes das músicas com cifra dos cultos recentes e próximos. Sem nível, vale o que as minhas últimas notas pedem.',
      tags: ['ensino'], operationId: 'verRodadaTom', security: seguranca,
      querystring: z.object({ semente: z.coerce.number().int().min(0).max(0xffffffff).optional(), nivel: z.coerce.number().pipe(NivelOuvido).optional() }),
      response: { 200: RodadaTom, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeTom(logado.banco, req.usuarioId!, req.query));

  logado.get('/praticas-livres', {
    schema: {
      summary: 'Meus treinos rápidos: nível, última nota e o que vale fazer agora',
      description: 'As práticas fora das aulas. `paraMim` diz se serve para o que eu toco (igrejas e nivelamento). `sugestao` é uma dessas: a primeira do dia retoma a que ficou abaixo de 70 ou, sem nenhuma, ataca o que mais escapa nas aulas e músicas; depois vem a que nunca foi feita ou está parada há mais tempo. `motivoDaSugestao` diz por quê. `sugestao` é nula quando todas já foram feitas hoje; `motivoDaSugestao`, também quando ela só nunca foi feita. Só eu vejo as minhas notas.',
      tags: ['ensino'], operationId: 'verTreinosRapidos', security: seguranca, response: { 200: TreinosRapidos, 401: Erro },
    },
  }, async (req) => treinosRapidos(logado.banco, req.usuarioId!));

  logado.get('/praticas-livres/evolucao', {
    schema: {
      summary: 'Minhas últimas notas em cada treino rápido',
      description: 'Até dez notas de cada treino que eu já fiz, da mais antiga para a mais nova, com o dia e o nível. Só eu vejo.',
      tags: ['ensino'], operationId: 'verEvolucaoDosTreinos', security: seguranca, response: { 200: EvolucaoDosTreinos, 401: Erro },
    },
  }, async (req) => evolucaoDosTreinos(logado.banco, req.usuarioId!));

  logado.post('/praticas-livres', {
    schema: {
      summary: 'Guarda uma prática fora das aulas: ouvido, ritmo, leitura, tom, graus ou vozes',
      description: 'Conta os minutos e o dia na minha prática. Não muda nível nem progresso de aula.',
      tags: ['ensino'], operationId: 'registrarPraticaLivre', security: seguranca,
      body: RegistrarPraticaLivre, response: { 201: OuvidoFeito, 400: Erro, 401: Erro },
    },
  }, async (req, res) => res.code(201).send(await registrarPraticaLivre(logado.banco, req.usuarioId!, req.body)));

  logado.get('/graus', {
    schema: {
      summary: 'Os acordes de um tom em graus e as músicas da igreja escritas assim',
      description: 'Os sete acordes do tom, o papel de cada um e caminhos comuns. Junto vão os acordes das músicas com cifra dos cultos recentes e próximos das minhas igrejas, '
        + 'no tom pedido; música menor num tom maior, ou o contrário, fica no tom do culto. Sem tom, vale o da primeira música. A letra nunca vai. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verGrausDoTom', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ tom: TomEscolhido.optional() }), response: { 200: TeoriaEmGraus, 400: Erro, 401: Erro },
    },
  }, async (req, res) => (await teoriaEmGraus(logado.banco, req.usuarioId!, req.query))
    ?? res.code(400).send({ erro: 'tom_invalido', mensagem: 'Escreva o tom como G, F# ou Em.' }));

  logado.get('/batidas', {
    schema: {
      summary: 'Batidas e levadas de um compasso para um instrumento',
      description: 'Cada uma com quando usar, o andamento em que funciona e o desenho, em tempos. No 6/8 o bpm conta a semínima pontuada. '
        + 'Sem compasso, vale o da primeira música com andamento dos cultos recentes e próximos das minhas igrejas; sem instrumento, o que eu toco.',
      tags: ['ensino'], operationId: 'verBatidas', security: seguranca,
      querystring: z.object({ instrumento: InstrumentoBatida.optional(), compasso: CompassoBatida.optional() }),
      response: { 200: VerBatidas, 400: Erro, 401: Erro },
    },
  }, async (req) => verBatidas(logado.banco, req.usuarioId!, req.query));

  logado.get('/escalas', {
    schema: {
      summary: 'A escala de um tom no braço ou no teclado',
      description: 'As notas da escala completa ou pentatônica, até três lugares no braço (ou uma oitava no teclado) e o caminho para praticar em cada um. '
        + 'Sem tom, vale o da primeira música dos cultos recentes e próximos das minhas igrejas; sem instrumento, o que eu toco. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verEscala', security: seguranca,
      querystring: MusicaDoTreinoRapido.extend({ tom: TomEscolhido.optional(), tipo: TipoEscala.optional(), instrumento: InstrumentoEscala.optional() }),
      response: { 200: EscalaDoTom, 400: Erro, 401: Erro },
    },
  }, async (req, res) => (await verEscala(logado.banco, req.usuarioId!, req.query))
    ?? res.code(400).send({ erro: 'tom_invalido', mensagem: 'Escreva o tom como G, F# ou Em.' }));

  logado.get('/trocas-de-acordes', {
    schema: {
      summary: 'Pares de acordes para treinar a troca em um minuto',
      description: 'Até quatro pares saem das trocas mais repetidas das músicas com cifra dos cultos recentes e próximos, em forma simples; o resto são pares comuns. '
        + 'Cada um vem com a posição da mão no violão e o meu recorde. A letra nunca vai. Com `musicaId` (e o `cultoId`, para o tom dele), começa pelas trocas dessa música.',
      tags: ['ensino'], operationId: 'verTrocasDeAcordes', security: seguranca, querystring: MusicaDoTreinoRapido, response: { 200: ListaParesDeAcordes, 400: Erro, 401: Erro },
    },
  }, async (req) => verTrocas(logado.banco, req.usuarioId!, req.query));

  logado.post('/trocas-de-acordes', {
    schema: {
      summary: 'Guardar quantas trocas fiz em um minuto',
      description: 'O recorde vale para o par nos dois sentidos. Conta um minuto no dia; 30 trocas valem nota 100.',
      tags: ['ensino'], operationId: 'registrarTrocasDeAcordes', security: seguranca,
      body: RegistrarTrocas, response: { 201: TrocasFeitas, 400: Erro, 401: Erro },
    },
  }, async (req, res) => res.code(201).send(await registrarTrocas(logado.banco, req.usuarioId!, req.body)));

  logado.get('/dedilhado', {
    schema: {
      summary: 'Desenhos de dedilhado e acordes para treinar',
      description: 'Os desenhos da mão direita e três sequências de até quatro acordes seguidos, com a posição no violão. Vêm primeiro as das músicas com cifra dos cultos recentes e próximos, '
        + 'em forma simples e com o desenho que cai bem no compasso; o resto são sequências comuns. A letra nunca vai. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verDedilhado', security: seguranca, querystring: MusicaDoTreinoRapido, response: { 200: TreinoDeDedilhado, 400: Erro, 401: Erro },
    },
  }, async (req) => verDedilhado(logado.banco, req.usuarioId!, req.query));

  logado.get('/inversoes/rodada', {
    schema: {
      summary: 'Uma rodada de trocar de acorde no teclado andando o mínimo',
      description: 'Três sequências de até quatro acordes seguidos, cada um na posição mais perto da anterior. Vêm primeiro as das músicas com cifra dos cultos recentes e próximos, em forma simples; '
        + 'o resto são sequências comuns. Quando duas posições andam o mesmo tanto, vem a mais perto de onde a mão começou. A letra nunca vai. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verRodadaInversoes', security: seguranca, querystring: MusicaDoTreinoRapido, response: { 200: RodadaInversoes, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeInversoes(logado.banco, req.usuarioId!, req.query));

  logado.get('/ligar-acordes/rodada', {
    schema: {
      summary: 'Uma rodada de ligar os acordes no baixo',
      description: 'Três sequências de até três trocas de acorde, primeiro as das músicas com cifra dos cultos recentes e próximos. Cada troca traz a nota de saída, a de chegada e as que levam até ela: '
        + 'as vizinhas da escala do tom e as de meio tom. Acordes a meio tom um do outro ficam de fora. Em acorde com barra vale a nota do baixo. A letra nunca vai. Com `musicaId` (e o `cultoId`, para o tom dele), começa por essa música.',
      tags: ['ensino'], operationId: 'verRodadaLigar', security: seguranca, querystring: MusicaDoTreinoRapido, response: { 200: RodadaLigar, 400: Erro, 401: Erro },
    },
  }, async (req) => rodadaDeLigar(logado.banco, req.usuarioId!, req.query));

  logado.get('/aquecimento', {
    schema: {
      summary: 'O aquecimento da voz, na minha extensão',
      description: 'De três a quatro exercícios curtos, do mais leve ao mais agudo, que sobem aos poucos sem sair da extensão que eu medi. '
        + 'Sem medida, `voz` escolhe uma faixa comum. Só a própria pessoa vê.',
      tags: ['ensino'], operationId: 'verAquecimento', security: seguranca,
      querystring: z.object({ voz: VozDoAquecimento.optional() }), response: { 200: Aquecimento, 400: Erro, 401: Erro },
    },
  }, async (req) => verAquecimento(logado.banco, req.usuarioId!, req.query.voz));

  logado.get('/vozes', {
    schema: {
      summary: 'Uma música da igreja aberta em soprano, contralto, tenor e baixo',
      description: 'As linhas são montadas pelo app a partir da cifra, no tom do culto; não são a melodia nem o arranjo da música. Vêm até oito acordes de cada parte. '
        + 'Sem musicaId, vale a primeira música com cifra dos cultos recentes e próximos das minhas igrejas; sem nenhuma, um caminho comum. A letra nunca vai.',
      tags: ['ensino'], operationId: 'cantarEmVozes', security: seguranca,
      querystring: MusicaDoTreinoRapido, response: { 200: CantarEmVozes, 400: Erro, 401: Erro, 404: Erro },
    },
  }, async (req, res) => (await cantarEmVozes(logado.banco, req.usuarioId!, req.query))
    ?? res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Esta música não está nos cultos recentes e próximos com cifra.' }));

  logado.get('/revisao/qualidade-notas', {
    schema: {
      summary: 'Quantas notas do app são contestadas, por tipo de exercício e entrada (revisores)',
      description: 'Soma dos últimos 90 dias, sem dizer de quem são. A meta é ficar abaixo de 5%.',
      tags: ['ensino'], operationId: 'verQualidadeNotas', security: seguranca, response: { 200: QualidadeNotas, 401: Erro, 403: Erro },
    },
  }, async (req, res) => (await qualidadeDasNotas(logado.banco, req.usuarioId!))
    ?? res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem revisa vê isto.' }));

  logado.get('/revisao/aulas', {
    schema: {
      summary: 'Avisos de erro nas aulas que ninguém resolveu (revisores)', description: 'Do mais antigo para o mais novo, sem dizer de quem são.',
      tags: ['ensino'], operationId: 'listarAvisosDeAulas', security: seguranca, response: { 200: AvisosDeAulas, 401: Erro, 403: Erro },
    },
  }, async (req, res) => (await avisosDeAulas(logado.banco, req.usuarioId!))
    ?? res.code(403).send({ erro: 'sem_permissao', mensagem: 'Só quem revisa vê isto.' }));

  logado.post('/revisao/aulas/:avisoId', {
    schema: {
      summary: 'Resolve um aviso de erro numa aula, com ou sem resposta (revisores)', tags: ['ensino'], operationId: 'resolverAvisoDaAula',
      security: seguranca, params: z.object({ avisoId: z.uuid() }), body: ResolverAvisoDaAula, response: { 204: z.null(), 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const r = await resolverAvisoDaAula(logado.banco, req.usuarioId!, req.params.avisoId, req.body.resposta);
    if (r === 'sem_permissao') return res.code(403).send({ erro: r, mensagem: 'Só quem revisa pode resolver.' });
    if (r === 'nao_encontrado') return res.code(404).send({ erro: r, mensagem: 'Esse aviso já foi resolvido.' });
    return res.code(204).send(null);
  });
};
