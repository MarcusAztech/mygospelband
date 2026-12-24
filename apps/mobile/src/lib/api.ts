import { LOCALE, tr } from '@/lib/idioma';
import { PreferenciasPush, type CategoriaPush, ListaLixeira, Restaurado, RestauradoMinisterio, AoApagarMinisterio, AoRemoverMembro, MovidoDeMinisterio, PausasMinisterio, ListaNotasMembro, NotaMembro, ReacoesDaMensagem, ReacoesDoRecado, AvisoDaConversaFeito, RecadoAlterado, type EmojiReacao } from '@mgb/contratos';
import { PontosDaPratica, AnotacaoAula, Caderno, RevisaoRapida, DiaDePratica, MesDePratica, AulaAberta, IdentidadeIgreja, Convite, Culto, Eu, ListaConquistas, ListaTrilhas, LembretePratica, MetaPratica, TreinoDoDia, ListaTreinosFeitos, Treino, TreinoFeito, type RegistrarTreino, type InstrumentoEnsino, Nivelamento, Progresso, ProgressoAula, type CriarNivelamento, IgrejaCriada, ListaCultos, ListaMembros, ListaMusicas, Musica, Saude, Sessao } from '@mgb/contratos';
import {
  DefinirAvatar, type Instrumento, ListaInstrumentosIgreja, ListaMinisterios, Ministerio, type SalvarMinisterio,
} from '@mgb/contratos';
import { BatidasCombinadas, type CombinarBatida, VerBatidas, type CompassoBatida, type InstrumentoBatida, RodadaEco, RodadaFrases, RodadaIntervalos, Dicionario, EvolucaoDosTreinos, Aquecimento, type VozDoAquecimento, EscalaDoTom, ListaParesDeAcordes, TreinoDeDedilhado, RodadaInversoes, RodadaLigar, RodadaNumeros, RodadaPalavras, RodadaDecorar, type MusicaDoTreinoRapido, TrocasFeitas, type RegistrarTrocas, type InstrumentoEscala, type TipoEscala, FilaRevisao, ListaPublicacoes, Publicacao, OuvidoFeito, ProvaNivelamento, QualidadeNotas, RodadaOuvido, RodadaPuxar, RodadaCompasso, RodadaCifra, RodadaLeitura, RodadaTom, RodadaTonica, TreinoDePulso, TreinosRapidos, RodadaRitmo, TeoriaEmGraus, CantarEmVozes, type NivelOuvido, type RegistrarPraticaLivre, DefinirMelodia, MinhaVoz, TonsPorVoz, type ExtensaoVoz, type ExtremosMelodia, type EnviarParaComunidade, type EnviarResultado } from '@mgb/contratos';
import { DadosDoLink, ListaMusicasEncontradas, ListaRepertorios, MomentosMarcados, Repertorio, type CriarMusicaIgreja, type CriarMusicasEmLote, MusicasCriadas, type DefinirRepertorio, type MarcarMomentos, type SalvarMusica, type SalvarRepertorio, type SalvarVersao, type SituacaoMusica } from '@mgb/contratos';
import { Preparo, ProntidaoCulto, type EstadoPreparo } from '@mgb/contratos';
import { EscalaFixa, ListaEscalasFixas, LugaresFixosFora, MeusLugaresFixos, type CriarEscalaFixa } from '@mgb/contratos';
import { Letra, ListaAchadasNaLetra, ListaLetras, ListaLetrasAnteriores, PaginaLetras, ListaLetrasEncontradas, ListaPedidosRetirada, type DecidirRetirada, type PedirRetirada, type SalvarLetra, VersoesComLetra } from '@mgb/contratos';
import { EstadoTelao, ImagemTelao, ListaImagensTelao, type ComandarTelao, type EnviarImagemTelao } from '@mgb/contratos';
import { EstadoBanda, EstadoSinal, Hora, type ComandarBanda, type MandarSinal } from '@mgb/contratos';
import { ListaPartituras, Partitura, type AnexarPartitura } from '@mgb/contratos';
import { AnotacaoMusica, VezesDaMusica, LinkConvidado, ListaAnotacoes, RelatorioEscala, RelatorioMusicas } from '@mgb/contratos';
import { PreviaExclusao } from '@mgb/contratos';
import { LeiturasDoRecado, ListaRecados, Recado } from '@mgb/contratos';
import { BuscaConversa, EnquetesDaConversa, FaltamVotar, ListaMinhasEnquetesFechadas, DenunciaFeita, EnqueteDaMensagem, ListaConversas, ListaDenuncias, ListaEnquetesSemMeuVoto, ListaMencoes, ListaMensagensSalvas, AtencaoDosMinisterios, ListaPassosMinisterio, PassoMinisterio, PassosDasPessoas, PassosPendentes, RelatorioMesMinisterio, type MudarPasso, ListaEquipamentos, Equipamento, ListaComprasMinisterio, CompraMinisterio, ComprasEsperando, ListaObrigados, Obrigado, ObrigadosParaMim, type Agradecer, type PedirCompra, type MudarCompra, type CadastrarEquipamento, type MudarEquipamento, ListaMetasMinisterio, ListaPedidosOracao, ListaSugestoesMinisterio, MetaMinisterio, type CriarMeta, type MudarMeta, OracoesParaMim, Orei, PedidoOracao, SalvarMensagem, SugestaoMandada, SugestoesNovas, MensagemConversa, MensagemFixada, PaginaConversa } from '@mgb/contratos';
import { CultoDuplicado, type DuplicarCulto } from '@mgb/contratos';
import { CoberturaMinisterio, CuidadoEquipe, IndicadoresMinisterio, ListaDatasEspeciais, PlanoEnsaio, Retrospectiva } from '@mgb/contratos';
import { ListaPedidosMinisterio, PedidoMinisterio, type Instrumento as InstrumentoPedido } from '@mgb/contratos';
import { ListaSemRetorno, MeuRetorno, RelatorioEncontros, RetornosDoEncontro, type DarRetorno } from '@mgb/contratos';
import { ChamadaDeVagas, ListaVagasAbertas, QuemPodePegar } from '@mgb/contratos';
import { AulaIndicada, AulasDaIgreja, AulasDoCulto, AulasIndicadas, IndicacaoEmGrupo, type IndicarEmGrupo, MinhasAulasIndicadas, type IndicarAula } from '@mgb/contratos';
import { ListaMinhasTarefas, ListaTarefas, TarefaCulto, type AlterarTarefa } from '@mgb/contratos';
import { Roteiro, type MomentoRoteiro } from '@mgb/contratos';
import { ListaTrocas } from '@mgb/contratos';
import { AparelhosPush, FichaCompleta, ListaConvidados, ListaMinistracoes, type InscreverPush } from '@mgb/contratos';
import { IndisponiveisNoCulto, Indisponibilidade, LinkAgenda, ListaHistorico, SugestaoEscala, CultosGerados, ListaIndisponibilidades, PreferenciasAvisos } from '@mgb/contratos';
// Ministério (escala): uma linha por recurso, para evitar conflito entre frentes.
import { Substitutos } from '@mgb/contratos';
import { type AlterarCulto, type TipoEvento } from '@mgb/contratos';
import { Membro, type PapelMembro } from '@mgb/contratos';
import { DefinirAniversario, ListaAniversariantes, ListaMarcosMinisterio, MeuHistoricoEscala, MeuJunto, MeuLimite, MeuMes, MeuMinimo, MeusInstrumentos, MudarNome, type Instrumento as InstrumentoContrato } from '@mgb/contratos';
import { z } from 'zod';
import { consulta } from './ensino/musica-pedida';
import { copiaVale, falhaDeRede, guardavel, redeOuCopia } from './rede-ou-copia';
import { apagarCopia, avisarRede, geracaoAtual, guardarCopia, lerCopia } from './sem-internet';
import { CobrancaEscala, EscalaPublicada } from '@mgb/contratos';
import { ListaPedidosDisponibilidade, PedidoDisponibilidade } from '@mgb/contratos';
import { MesPreenchido } from '@mgb/contratos';
import { Cheguei, DefinirPresenca } from '@mgb/contratos';
import { MeuPlano, PaginaDePagamento, PlanoDaIgreja, type AbrirPortal, type IdPlanoIgreja } from '@mgb/contratos';
import { AvisosDeAulas, LinkDoResponsavel, MeuAvisoDaAula, RespostaDoProfessor, SituacaoProfessor, type PerguntarAoProfessor } from '@mgb/contratos';
import {
  type AbrirVaga, AvaliacoesDaPessoa, type AvaliarNaRede, type BuscarMusicos, type BuscarVagas, Cidade, ConviteAberto, ConviteRede, type CriarConviteRede, type DenunciarNaRede, ListaBloqueados, ListaCidades, ListaConvitesRede, ListaDenunciasRede,
  ListaMusicosPerto, ListaVagasRede, MensagemRede, type OferecerNaVaga, VagaCriada, VagaRedeAberta, MinhaRede, type Posicao, type ResponderConviteRede, type SalvarPerfilRede,
} from '@mgb/contratos';
import { Equipe, EquipeEscalada, ListaEquipes, type SalvarEquipe } from '@mgb/contratos';

/**
 * Endereço da API. No celular com Expo Go, "localhost" é o próprio celular:
 * use o IP do computador na rede ou o endereço publicado da API.
 */
/**
 * Endereço da API. Sem EXPO_PUBLIC_API_URL, usa a API publicada (o celular não enxerga o localhost).
 * Vazio ("") = mesma origem: é assim que o app web servido pela própria API chama /v1.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://mygospelband.aztech.dev.br';

export class ErroApi extends Error {
  constructor(readonly status: number, mensagem: string) {
    super(mensagem);
  }
}

interface Opcoes {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  token?: string | null;
  sinal?: AbortSignal;
}

async function chamar(caminho: string, opcoes: Opcoes = {}): Promise<Response> {
  // A API responde os erros no idioma do app.
  const cabecalhos: Record<string, string> = { 'accept-language': LOCALE };
  if (opcoes.corpo !== undefined) cabecalhos['content-type'] = 'application/json';
  if (opcoes.token) cabecalhos.authorization = `Bearer ${opcoes.token}`;
  const resposta = await fetch(`${API_URL}${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: cabecalhos,
    signal: opcoes.sinal,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  }).catch((e: unknown) => { throw falhaDeRede(e); });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new ErroApi(resposta.status, erro?.mensagem ?? tr('A API respondeu {0}', resposta.status));
  }
  return resposta;
}

async function pedir<T extends z.ZodType>(caminho: string, esquema: T, opcoes: Opcoes = {}): Promise<z.infer<T>> {
  if (!opcoes.metodo && guardavel(caminho)) return pedirComCopia(caminho, esquema, opcoes);
  const resposta = await chamar(caminho, opcoes);
  if (resposta.status === 204) return esquema.parse(null);
  // Valida a resposta com o mesmo contrato do servidor.
  return esquema.parse(await resposta.json());
}

/** O que a banda usa no culto e o que se estuda: guarda uma cópia e recorre a ela quando a internet falha. */
async function pedirComCopia<T extends z.ZodType>(caminho: string, esquema: T, opcoes: Opcoes): Promise<z.infer<T>> {
  const geracao = geracaoAtual();
  const rede = chamar(caminho, opcoes).then(async (r) => {
    const dados: unknown = await r.json();
    void guardarCopia(caminho, dados, geracao);
    return dados;
  }, async (e: unknown) => {
    // Saiu da igreja, sessão encerrada ou culto apagado: a cópia não vale mais.
    if (e instanceof ErroApi && [401, 403, 404].includes(e.status)) await apagarCopia(caminho);
    throw e;
  });
  const { dados, em } = await redeOuCopia(rede, async () => {
    const copia = await lerCopia(caminho);
    return copia && copiaVale(caminho, copia.dados, Date.now()) ? copia : null;
  }, (e) => e instanceof ErroApi && e.status < 500);
  if (geracao === geracaoAtual()) avisarRede(em);
  return esquema.parse(dados);
}

export const api = {
  saude: () => pedir('/saude', Saude),
  musicas: () => pedir('/v1/musicas', ListaMusicas),
  pedirCodigo: (email: string) =>
    pedir('/v1/auth/codigo', z.object({ enviado: z.literal(true) }), { metodo: 'POST', corpo: { email } }),
  entrar: (email: string, codigo: string, aparelho?: string) =>
    pedir('/v1/auth/entrar', Sessao, { metodo: 'POST', corpo: { email, codigo, aparelho } }),
  sair: (token: string) => pedir('/v1/auth/sair', z.null(), { metodo: 'POST', token }),
  eu: (token: string) => pedir('/v1/eu', Eu, { token }),
  previaExclusao: (token: string) => pedir('/v1/eu/exclusao', PreviaExclusao, { token }),
  excluirConta: (token: string, email: string) => pedir('/v1/eu', z.null(), { metodo: 'DELETE', corpo: { email }, token }),
  criarIgreja: (token: string, nome: string) =>
    pedir('/v1/igrejas', IgrejaCriada, { metodo: 'POST', corpo: { nome }, token }),
  criarConvite: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/convites`, Convite, { metodo: 'POST', corpo: {}, token }),
  aceitarConvite: (token: string, codigo: string) =>
    pedir('/v1/convites/aceitar', z.object({ igrejaId: z.uuid() }), { metodo: 'POST', corpo: { codigo }, token }),
  cultos: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/cultos`, ListaCultos, { token }),
  cultosEntre: (token: string, igrejaId: string, de: Date, ate: Date) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos?de=${encodeURIComponent(de.toISOString())}&ate=${encodeURIComponent(ate.toISOString())}`, ListaCultos, { token }),
  copiarEscala: (token: string, igrejaId: string, cultoId: string, deCultoId: string, rascunho: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/copiar-escala/${deCultoId}?rascunho=${rascunho}`, EquipeEscalada, { metodo: 'POST', token }),
  confirmarEscala: (token: string, igrejaId: string, escalaId: string, confirmacao: 'confirmado' | 'recusado') =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/confirmacao`, z.object({ confirmacao: z.string() }),
      { metodo: 'POST', corpo: { confirmacao }, token }),
  confirmarTodasEscalas: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/confirmar-todas`, z.object({ confirmadas: z.number() }), { metodo: 'POST', token }),
  criarCulto: (token: string, igrejaId: string, data: string, local?: string, extra: { tipo?: TipoEvento; titulo?: string } = {}) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos`, Culto, { metodo: 'POST', corpo: { data, local, ...extra }, token }),
  alterarCulto: (token: string, igrejaId: string, cultoId: string, mudancas: AlterarCulto) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}`, Culto, { metodo: 'PATCH', corpo: mudancas, token }),
  cancelarCulto: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}`, z.null(), { metodo: 'DELETE', token }),
  escalar: (token: string, igrejaId: string, cultoId: string, membroId: string, funcao: string, tom?: string, rascunho?: boolean, aprendiz?: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/escala`, Culto,
      { metodo: 'POST', corpo: { membroId, funcao, tom: tom || undefined, rascunho, aprendiz: aprendiz || undefined }, token }),
  preencherMes: (token: string, igrejaId: string, mes: string, ministerioId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escala-do-mes/preencher`, MesPreenchido, { metodo: 'POST', corpo: { mes, ministerioId }, token }),
  publicarEscala: (token: string, igrejaId: string, cultoIds: string[]) =>
    pedir(`/v1/igrejas/${igrejaId}/escala/publicar`, EscalaPublicada, { metodo: 'POST', corpo: { cultoIds }, token }),
  desescalar: (token: string, igrejaId: string, escalaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}`, z.null(), { metodo: 'DELETE', token }),
  definirRepertorio: (token: string, igrejaId: string, cultoId: string, itens: DefinirRepertorio['itens']) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/repertorio`, Culto, { metodo: 'PUT', corpo: { itens }, token }),
  musicasDaIgreja: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas?limite=1000`, ListaMusicas, { token }),
  membros: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/membros`, ListaMembros, { token }),
  definirAniversario: (token: string, aniversario: string | null) =>
    pedir('/v1/eu/aniversario', DefinirAniversario, { metodo: 'PUT', corpo: { aniversario }, token }),
  fichaMembro: (token: string, igrejaId: string, membroId: string, dias: number) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/ficha?dias=${dias}`, FichaCompleta, { token }),
  meuHistoricoEscala: (token: string, igrejaId: string, dias: number) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/historico-escala?dias=${dias}`, MeuHistoricoEscala, { token }),
  aniversariantes: (token: string, igrejaId: string, dias = 7, ministerioId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/aniversariantes?dias=${dias}${ministerioId ? `&ministerio=${ministerioId}` : ''}`, ListaAniversariantes, { token }),
  marcosMinisterio: (token: string, igrejaId: string, dias = 7) =>
    pedir(`/v1/igrejas/${igrejaId}/marcos-ministerio?dias=${dias}`, ListaMarcosMinisterio, { token }),
  mudarNome: (token: string, nome: string) => pedir('/v1/eu/nome', MudarNome, { metodo: 'PUT', corpo: { nome }, token }),
  definirMeuJunto: (token: string, igrejaId: string, membroIds: string[]) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/junto`, MeuJunto, { metodo: 'PUT', corpo: { membroIds }, token }),
  definirMeuMinimo: (token: string, igrejaId: string, minPorMes: number | null) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/minimo`, MeuMinimo, { metodo: 'PUT', corpo: { minPorMes }, token }),
  definirMeuLimite: (token: string, igrejaId: string, maxPorMes: number | null) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/limite`, MeuLimite, { metodo: 'PUT', corpo: { maxPorMes }, token }),
  definirMeusInstrumentos: (token: string, igrejaId: string, instrumentos: InstrumentoContrato[]) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/instrumentos`, MeusInstrumentos, { metodo: 'PUT', corpo: { instrumentos }, token }),
  alterarPapel: (token: string, igrejaId: string, membroId: string, papel: PapelMembro) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}`, Membro, { metodo: 'PATCH', corpo: { papel }, token }),
  aoRemoverMembro: (token: string, igrejaId: string, membroId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/ao-remover`, AoRemoverMembro, { token }),
  removerMembro: (token: string, igrejaId: string, membroId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}`, z.null(), { metodo: 'DELETE', token }),
  // ---------- Ensino ----------
  trilhas: () => pedir('/v1/trilhas', ListaTrilhas),
  treino: (token: string, igrejaId: string, cultoId: string, musicaId: string, instrumento: InstrumentoEnsino, batida?: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/musicas/${musicaId}/treino?instrumento=${instrumento}${batida ? `&batida=${encodeURIComponent(batida)}` : ''}`, Treino, { token }),
  treinosFeitos: (token: string, igrejaId: string, musicaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/treinos`, ListaTreinosFeitos, { token }),
  registrarTreino: (token: string, igrejaId: string, musicaId: string, treino: RegistrarTreino) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/treinos`, TreinoFeito, { metodo: 'POST', corpo: treino, token }),
  aula: (aulaId: string) => pedir(`/v1/aulas/${aulaId}`, AulaAberta),
  caderno: (token: string) => pedir('/v1/caderno', Caderno, { token }),
  anotarNaAula: (token: string, aulaId: string, texto: string) => pedir(`/v1/aulas/${aulaId}/anotacao`, AnotacaoAula, { metodo: 'PUT', corpo: { texto }, token }),
  revisaoRapida: (token: string) => pedir('/v1/revisao-rapida', RevisaoRapida, { token }),
  diaDePratica: (token: string, dia: string) => pedir(`/v1/praticas/dia?dia=${dia}`, DiaDePratica, { token }),
  mesDePratica: (token: string, mes: string) => pedir(`/v1/praticas/mes?mes=${mes}`, MesDePratica, { token }),
  pontosDaPratica: (token: string) => pedir('/v1/praticas/pontos', PontosDaPratica, { token }),
  treinoDoDia: (token: string) => pedir('/v1/treino-do-dia', TreinoDoDia, { token }),
  conquistas: (token: string) => pedir('/v1/conquistas', ListaConquistas, { token }),
  definirLembretePratica: (token: string, hora: number | null) => pedir('/v1/lembrete-pratica', LembretePratica, { metodo: 'PUT', corpo: { hora }, token }),
  definirMetaPratica: (token: string, minutos: number) => pedir('/v1/meta-pratica', MetaPratica, { metodo: 'PUT', corpo: { minutos }, token }),
  progresso: (token: string) => pedir('/v1/progresso', Progresso, { token }),
  enviarResultado: (token: string, aulaId: string, corpo: EnviarResultado) =>
    pedir(`/v1/aulas/${aulaId}/resultado`, ProgressoAula, { metodo: 'POST', corpo, token }),
  minhaVoz: (token: string) => pedir('/v1/eu/voz', MinhaVoz, { token }),
  definirMinhaVoz: (token: string, voz: ExtensaoVoz | null) => pedir('/v1/eu/voz', MinhaVoz, { metodo: 'PUT', corpo: { voz }, token }),
  tonsPorVoz: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/tons-por-voz`, TonsPorVoz, { token }),
  definirMelodia: (token: string, igrejaId: string, musicaId: string, versaoId: string, melodia: ExtremosMelodia | null) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/melodia`, DefinirMelodia, { metodo: 'PUT', corpo: { melodia }, token }),
  graus: (token: string, tom?: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/graus${consulta({ tom, ...comecar })}`, TeoriaEmGraus, { token }),
  professor: (token: string) => pedir('/v1/professor', SituacaoProfessor, { token }),
  informarNascimento: (token: string, nascimento: string) =>
    pedir('/v1/professor/idade', SituacaoProfessor, { metodo: 'PUT', corpo: { nascimento }, token }),
  linkDoResponsavel: (token: string) => pedir('/v1/professor/link-responsavel', LinkDoResponsavel, { token }),
  perguntarAoProfessor: (token: string, corpo: PerguntarAoProfessor) => pedir('/v1/professor/perguntas', RespostaDoProfessor, { metodo: 'POST', corpo, token }),
  aquecimento: (token: string, voz: VozDoAquecimento) => pedir(`/v1/aquecimento?voz=${voz}`, Aquecimento, { token }),
  cantarEmVozes: (token: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/vozes${consulta(comecar)}`, CantarEmVozes, { token }),
  rodadaOuvido: (token: string, nivel?: NivelOuvido) => pedir(`/v1/ouvido/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaOuvido, { token }),
  dicionario: () => pedir('/v1/dicionario', Dicionario),
  evolucaoDosTreinos: (token: string) => pedir('/v1/praticas-livres/evolucao', EvolucaoDosTreinos, { token }),
  treinosRapidos: (token: string) => pedir('/v1/praticas-livres', TreinosRapidos, { token }),
  escala: (token: string, pedido: { tom?: string; tipo?: TipoEscala; instrumento?: InstrumentoEscala } & MusicaDoTreinoRapido) => {
    const q = Object.entries(pedido).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    return pedir(`/v1/escalas${q && `?${q}`}`, EscalaDoTom, { token });
  },
  batidas: (token: string, pedido: { instrumento?: InstrumentoBatida; compasso?: CompassoBatida }) => {
    const q = Object.entries(pedido).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    return pedir(`/v1/batidas${q && `?${q}`}`, VerBatidas, { token });
  },
  batidasCombinadas: (token: string, igrejaId: string, musicaId: string) => pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/batidas`, BatidasCombinadas, { token }),
  combinarBatida: (token: string, igrejaId: string, musicaId: string, corpo: CombinarBatida) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/batidas`, BatidasCombinadas, { metodo: 'PUT', corpo, token }),
  trocasDeAcordes: (token: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/trocas-de-acordes${consulta(comecar)}`, ListaParesDeAcordes, { token }),
  registrarTrocas: (token: string, corpo: RegistrarTrocas) => pedir('/v1/trocas-de-acordes', TrocasFeitas, { metodo: 'POST', corpo, token }),
  dedilhado: (token: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/dedilhado${consulta(comecar)}`, TreinoDeDedilhado, { token }),
  rodadaInversoes: (token: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/inversoes/rodada${consulta(comecar)}`, RodadaInversoes, { token }),
  rodadaLigar: (token: string, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/ligar-acordes/rodada${consulta(comecar)}`, RodadaLigar, { token }),
  rodadaFrases: (token: string, nivel?: NivelOuvido) => pedir(`/v1/frases/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaFrases, { token }),
  rodadaIntervalos: (token: string, nivel?: NivelOuvido) => pedir(`/v1/intervalos/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaIntervalos, { token }),
  rodadaCifra: (token: string, nivel?: NivelOuvido) => pedir(`/v1/cifra/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaCifra, { token }),
  rodadaDecorar: (token: string, nivel?: NivelOuvido, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/decorar/rodada${consulta({ nivel, ...comecar })}`, RodadaDecorar, { token }),
  rodadaPalavras: (token: string, nivel?: NivelOuvido) => pedir(`/v1/palavras/rodada${consulta({ nivel })}`, RodadaPalavras, { token }),
  rodadaNumeros: (token: string, nivel?: NivelOuvido, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/numeros/rodada${consulta({ nivel, ...comecar })}`, RodadaNumeros, { token }),
  rodadaTonica: (token: string, nivel?: NivelOuvido) => pedir(`/v1/tonica/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaTonica, { token }),
  rodadaTom: (token: string, nivel?: NivelOuvido) => pedir(`/v1/tom/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaTom, { token }),
  rodadaCompasso: (token: string, nivel?: NivelOuvido) => pedir(`/v1/compasso/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaCompasso, { token }),
  rodadaPuxar: (token: string, nivel?: NivelOuvido, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/puxar/rodada${consulta({ nivel, ...comecar })}`, RodadaPuxar, { token }),
  pulso: (token: string, nivel?: NivelOuvido, comecar: MusicaDoTreinoRapido = {}) => pedir(`/v1/pulso${consulta({ nivel, ...comecar })}`, TreinoDePulso, { token }),
  rodadaLeitura: (token: string, nivel?: NivelOuvido) => pedir(`/v1/leitura/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaLeitura, { token }),
  rodadaEco: (token: string, nivel?: NivelOuvido) => pedir(`/v1/eco/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaEco, { token }),
  rodadaRitmo: (token: string, nivel?: NivelOuvido) => pedir(`/v1/ritmo/rodada${nivel ? `?nivel=${nivel}` : ''}`, RodadaRitmo, { token }),
  registrarPraticaLivre: (token: string, corpo: RegistrarPraticaLivre) => pedir('/v1/praticas-livres', OuvidoFeito, { metodo: 'POST', corpo, token }),
  provaNivelamento: (instrumento: InstrumentoEnsino) => pedir(`/v1/nivelamentos/prova/${instrumento}`, ProvaNivelamento),
  nivelar: (token: string, corpo: CriarNivelamento) =>
    pedir('/v1/nivelamentos', Nivelamento, { metodo: 'POST', corpo, token }),
  definirIdentidade: (token: string, igrejaId: string, cor: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/identidade`, IdentidadeIgreja, { metodo: 'PUT', corpo: { cor }, token }),
  // ---------- Ministérios, instrumentos da igreja, convidados e avatar ----------
  ministerios: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/ministerios`, ListaMinisterios, { token }),
  criarMinisterio: (token: string, igrejaId: string, corpo: SalvarMinisterio) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios`, Ministerio, { metodo: 'POST', corpo, token }),
  alterarMinisterio: (token: string, igrejaId: string, ministerioId: string, corpo: SalvarMinisterio) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}`, Ministerio, { metodo: 'PUT', corpo, token }),
  aoApagarMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/ao-apagar`, AoApagarMinisterio, { token }),
  duplicarMinisterio: (token: string, igrejaId: string, ministerioId: string, corpo: { nome: string; comPessoas: boolean }) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/duplicar`, Ministerio, { metodo: 'POST', corpo, token }),
  apagarMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}`, z.null(), { metodo: 'DELETE', token }),
  notasDoMembro: (token: string, igrejaId: string, membroId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/notas`, ListaNotasMembro, { token }),
  criarNotaMembro: (token: string, igrejaId: string, membroId: string, texto: string) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/notas`, NotaMembro, { metodo: 'POST', corpo: { texto }, token }),
  apagarNotaMembro: (token: string, igrejaId: string, notaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/notas-membro/${notaId}`, z.null(), { metodo: 'DELETE', token }),
  pausasDoMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/pausas`, PausasMinisterio, { token }),
  moverDeMinisterio: (token: string, igrejaId: string, de: string, membroId: string, para: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${de}/membros/${membroId}/mover`, MovidoDeMinisterio, { metodo: 'POST', corpo: { para }, token }),
  definirMembrosMinisterio: (token: string, igrejaId: string, ministerioId: string, membros: { membroId: string; instrumentos: Instrumento[] }[]) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/membros`, Ministerio, { metodo: 'PUT', corpo: { membros }, token }),
  instrumentosIgreja: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/instrumentos`, ListaInstrumentosIgreja, { token }),
  definirInstrumentosIgreja: (token: string, igrejaId: string, itens: { instrumento: Instrumento; nome: string; quantidade: number }[]) =>
    pedir(`/v1/igrejas/${igrejaId}/instrumentos`, ListaInstrumentosIgreja, { metodo: 'PUT', corpo: { itens }, token }),
  cultosDoMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos?ministerioId=${ministerioId}`, ListaCultos, { token }),
  criarCultoNoMinisterio: (token: string, igrejaId: string, data: string, ministerioId: string, local?: string,
    extra: { tipo?: TipoEvento; titulo?: string } = {}) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos`, Culto, { metodo: 'POST', corpo: { data, local, ministerioId, ...extra }, token }),
  chavePush: (token: string) => pedir('/v1/push/chave', z.object({ chave: z.string() }), { token }),
  meusAparelhosPush: (token: string) => pedir('/v1/eu/push', AparelhosPush, { token }),
  ligarPush: (token: string, corpo: InscreverPush) => pedir('/v1/eu/push', z.object({ id: z.string() }), { metodo: 'POST', corpo, token }),
  desligarPush: (token: string, id: string) => pedir(`/v1/eu/push/${id}`, z.null(), { metodo: 'DELETE', token }),
  preferenciasPush: (token: string) => pedir('/v1/eu/push/preferencias', PreferenciasPush, { token }),
  definirPreferenciasPush: (token: string, silenciados: CategoriaPush[]) =>
    pedir('/v1/eu/push/preferencias', PreferenciasPush, { metodo: 'PUT', corpo: { silenciados }, token }),
  testarPush: (token: string) => pedir('/v1/eu/push/teste', z.object({ enviados: z.number() }), { metodo: 'POST', token }),
  tarefas: (token: string, igrejaId: string, cultoId: string) => pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/tarefas`, ListaTarefas, { token }),
  criarTarefa: (token: string, igrejaId: string, cultoId: string, texto: string, responsavelId: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/tarefas`, TarefaCulto, { metodo: 'POST', corpo: { texto, responsavelId }, token }),
  alterarTarefa: (token: string, igrejaId: string, tarefaId: string, mudar: AlterarTarefa) =>
    pedir(`/v1/igrejas/${igrejaId}/tarefas/${tarefaId}`, TarefaCulto, { metodo: 'PATCH', corpo: mudar, token }),
  apagarTarefa: (token: string, igrejaId: string, tarefaId: string) => pedir(`/v1/igrejas/${igrejaId}/tarefas/${tarefaId}`, z.null(), { metodo: 'DELETE', token }),
  marcarTarefa: (token: string, igrejaId: string, tarefaId: string, feita: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/tarefas/${tarefaId}/feita`, z.object({ feita: z.boolean() }), { metodo: 'PUT', corpo: { feita }, token }),
  copiarTarefas: (token: string, igrejaId: string, cultoId: string, deCultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/tarefas/copiar/${deCultoId}`, ListaTarefas, { metodo: 'POST', token }),
  minhasAulasIndicadas: (token: string) => pedir('/v1/eu/aulas-indicadas', MinhasAulasIndicadas, { token }),
  aulasIndicadas: (token: string, igrejaId: string, membroId: string) => pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/aulas-indicadas`, AulasIndicadas, { token }),
  indicarAula: (token: string, igrejaId: string, membroId: string, corpo: IndicarAula) =>
    pedir(`/v1/igrejas/${igrejaId}/membros/${membroId}/aulas-indicadas`, AulaIndicada, { metodo: 'POST', corpo, token }),
  aulasDaIgreja: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/aulas-indicadas`, AulasDaIgreja, { token }),
  aulasDoCulto: (token: string, igrejaId: string, cultoId: string) => pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/aulas`, AulasDoCulto, { token }),
  indicarEmGrupo: (token: string, igrejaId: string, corpo: IndicarEmGrupo) =>
    pedir(`/v1/igrejas/${igrejaId}/aulas-indicadas`, IndicacaoEmGrupo, { metodo: 'POST', corpo, token }),
  retirarAulaIndicada: (token: string, igrejaId: string, id: string) => pedir(`/v1/igrejas/${igrejaId}/aulas-indicadas/${id}`, z.null(), { metodo: 'DELETE', token }),
  vagasAbertas: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/vagas-abertas`, ListaVagasAbertas, { token }),
  pegarVaga: (token: string, igrejaId: string, cultoId: string, funcao: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/pegar-vaga`, z.object({ escalaId: z.uuid(), funcao: z.string() }), { metodo: 'POST', corpo: { funcao }, token }),
  quemPodePegar: (token: string, igrejaId: string, cultoId: string) => pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/quem-pode-pegar`, QuemPodePegar, { token }),
  chamarVagas: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/chamar-vagas`, ChamadaDeVagas, { metodo: 'POST', token }),
  minhasTarefas: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/eu/tarefas`, ListaMinhasTarefas, { token }),
  minhasMinistracoes: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/minhas-ministracoes`, ListaMinistracoes, { token }),
  convidados: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/convidados`, ListaConvidados, { token }),
  escalarConvidado: (token: string, igrejaId: string, cultoId: string, nome: string, contato: string, funcao: string, rascunho?: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/escala`, Culto,
      { metodo: 'POST', corpo: { convidado: { nome, contato: contato || undefined }, funcao, rascunho }, token }),
  definirAvatar: (token: string, avatar: string | null) =>
    pedir('/v1/eu/avatar', DefinirAvatar, { metodo: 'PUT', corpo: { avatar }, token }),
  /** Com membroId (só liderança): os dias de outra pessoa da igreja. */
  indisponibilidades: (token: string, igrejaId: string, membroId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/indisponibilidades${membroId ? `?membroId=${membroId}` : ''}`, ListaIndisponibilidades, { token }),
  marcarIndisponivel: (token: string, igrejaId: string, inicio: string, fim: string, recorrencia?: string, membroId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/indisponibilidades`, Indisponibilidade, { metodo: 'POST', corpo: { inicio, fim, recorrencia, membroId }, token }),
  pedidosDisponibilidade: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/disponibilidade/pedidos`, ListaPedidosDisponibilidade, { token }),
  pedirDisponibilidade: (token: string, igrejaId: string, mes: string, prazo: string) =>
    pedir(`/v1/igrejas/${igrejaId}/disponibilidade/pedidos`, PedidoDisponibilidade, { metodo: 'POST', corpo: { mes, prazo, avisarPorEmail: true }, token }),
  cobrarDisponibilidade: (token: string, igrejaId: string, pedidoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/disponibilidade/pedidos/${pedidoId}/cobrar`, z.object({ lembrados: z.number() }), { metodo: 'POST', token }),
  apagarPedidoDisponibilidade: (token: string, igrejaId: string, pedidoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/disponibilidade/pedidos/${pedidoId}`, z.null(), { metodo: 'DELETE', token }),
  responderDisponibilidade: (token: string, igrejaId: string, pedidoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/disponibilidade/pedidos/${pedidoId}/resposta`, z.null(), { metodo: 'POST', token }),
  definirPresenca: (token: string, igrejaId: string, escalaId: string, presente: boolean | null) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/presenca`, DefinirPresenca, { metodo: 'PUT', corpo: { presente }, token }),
  marcarCheguei: (token: string, igrejaId: string, escalaId: string, chegou: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/cheguei`, Cheguei, { metodo: 'PUT', corpo: { chegou }, token }),
  equipes: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/equipes`, ListaEquipes, { token }),
  criarEquipe: (token: string, igrejaId: string, corpo: SalvarEquipe) =>
    pedir(`/v1/igrejas/${igrejaId}/equipes`, Equipe, { metodo: 'POST', corpo, token }),
  apagarEquipe: (token: string, igrejaId: string, equipeId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/equipes/${equipeId}`, z.null(), { metodo: 'DELETE', token }),
  escalarEquipe: (token: string, igrejaId: string, cultoId: string, equipeId: string, rascunho: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/equipe/${equipeId}?rascunho=${rascunho}`, EquipeEscalada, { metodo: 'POST', token }),
  linkConvidado: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/link-convidado`, LinkConvidado, { token }),
  avisarRepertorio: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/repertorio/avisar`, CobrancaEscala, { metodo: 'POST', token }),
  cobrarEscala: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/cobrar`, CobrancaEscala, { metodo: 'POST', token }),
  apagarIndisponibilidade: (token: string, igrejaId: string, id: string) =>
    pedir(`/v1/igrejas/${igrejaId}/indisponibilidades/${id}`, z.null(), { metodo: 'DELETE', token }),
  lixeira: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/lixeira`, ListaLixeira, { token }),
  restaurarDaLixeira: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/lixeira/${cultoId}/restaurar`, Restaurado, { metodo: 'POST', token }),
  restaurarMinisterioDaLixeira: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/lixeira/ministerios/${ministerioId}/restaurar`, RestauradoMinisterio, { metodo: 'POST', token }),
  historico: (token: string, igrejaId: string, antes?: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/historico?limite=40${antes ? `&antes=${encodeURIComponent(antes)}` : ''}`, ListaHistorico, { token }),
  cultosDoPeriodo: (token: string, igrejaId: string, de: string, ate: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`, ListaCultos, { token }),
  roteiro: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/roteiro`, Roteiro, { token }),
  definirRoteiro: (token: string, igrejaId: string, cultoId: string, momentos: MomentoRoteiro[]) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/roteiro`, Roteiro, { metodo: 'PUT', corpo: { momentos }, token }),
  trocas: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/trocas`, ListaTrocas, { token }),
  pedirTroca: (token: string, igrejaId: string, escalaId: string, recado?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/troca`, z.object({ avisados: z.number() }), { metodo: 'POST', corpo: { recado: recado || undefined }, token }),
  cancelarTroca: (token: string, igrejaId: string, escalaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/troca`, z.null(), { metodo: 'DELETE', token }),
  assumirTroca: (token: string, igrejaId: string, escalaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/assumir`, z.object({ funcao: z.string(), cultoId: z.string() }), { metodo: 'POST', token }),
  meuRetorno: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/retorno`, MeuRetorno, { token }),
  darRetorno: (token: string, igrejaId: string, cultoId: string, corpo: DarRetorno) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/retorno`, MeuRetorno, { metodo: 'PUT', corpo, token }),
  retornos: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/retornos`, RetornosDoEncontro, { token }),
  relatorioEncontros: (token: string, igrejaId: string, dias: number, ministerioId?: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/relatorio-encontros?dias=${dias}${ministerioId ? `&ministerioId=${ministerioId}` : ''}`, RelatorioEncontros, { token }),
  duplicarCulto: (token: string, igrejaId: string, cultoId: string, corpo: Partial<DuplicarCulto> & { data: string }) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/duplicar`, CultoDuplicado, { metodo: 'POST', corpo, token }),
  datasEspeciais: (token: string, igrejaId: string, dias = 120) =>
    pedir(`/v1/igrejas/${igrejaId}/datas-especiais?dias=${dias}`, ListaDatasEspeciais, { token }),
  retrospectiva: (token: string, igrejaId: string, ano?: number) =>
    pedir(`/v1/igrejas/${igrejaId}/retrospectiva${ano ? `?ano=${ano}` : ''}`, Retrospectiva, { token }),
  planoEnsaio: (token: string, igrejaId: string, cultoId: string, minutos: number) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/plano-ensaio?minutos=${minutos}`, PlanoEnsaio, { token }),
  indicadoresMinisterio: (token: string, igrejaId: string, ministerioId: string, meses = 6) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/indicadores?meses=${meses}`, IndicadoresMinisterio, { token }),
  acrescentarInstrumento: (token: string, igrejaId: string, ministerioId: string, membroId: string, instrumento: Instrumento) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/membros/${membroId}/instrumentos`, Ministerio, { metodo: 'POST', corpo: { instrumento }, token }),
  meuMes: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/mes`, MeuMes, { token }),
  meusLugaresFixos: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/lugares-fixos`, MeusLugaresFixos, { token }),
  lugaresFixosFora: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/lugares-fixos-fora`, LugaresFixosFora, { token }),
  escalasFixas: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/escalas-fixas`, ListaEscalasFixas, { token }),
  criarEscalaFixa: (token: string, igrejaId: string, ministerioId: string, corpo: CriarEscalaFixa) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/escalas-fixas`, EscalaFixa, { metodo: 'POST', corpo, token }),
  apagarEscalaFixa: (token: string, igrejaId: string, id: string) =>
    pedir(`/v1/igrejas/${igrejaId}/escalas-fixas/${id}`, z.null(), { metodo: 'DELETE', token }),
  coberturaMinisterio: (token: string, igrejaId: string, ministerioId: string, dias = 90) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/cobertura?dias=${dias}`, CoberturaMinisterio, { token }),
  cuidadoEquipe: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/cuidado`, CuidadoEquipe, { token }),
  pedidosMinisterio: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/pedidos-ministerio`, ListaPedidosMinisterio, { token }),
  pedirMinisterio: (token: string, igrejaId: string, ministerioId: string, instrumentos: InstrumentoPedido[], recado: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/pedidos`, PedidoMinisterio, { metodo: 'POST', corpo: { instrumentos, recado }, token }),
  sairDoMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/sair`, z.null(), { metodo: 'POST', token }),
  desistirMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/pedidos/meu`, z.null(), { metodo: 'DELETE', token }),
  decidirPedido: (token: string, igrejaId: string, pedidoId: string, aceitar: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/pedidos-ministerio/${pedidoId}/decidir`, PedidoMinisterio, { metodo: 'POST', corpo: { aceitar }, token }),
  semRetorno: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/sem-retorno`, ListaSemRetorno, { token }),
  avisoDaConversa: (token: string, igrejaId: string, ministerioId: string, ligado: boolean, horas?: number) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa/aviso`, AvisoDaConversaFeito, { metodo: 'PUT', corpo: { ligado, ...(horas ? { horas } : {}) }, token }),
  conversas: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversas`, ListaConversas, { token }),
  conversa: (token: string, igrejaId: string, ministerioId: string, o: { antes?: string; depois?: string } = {}) => {
    const q = o.depois ? `?depois=${o.depois}` : o.antes ? `?antes=${o.antes}` : '';
    return pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa${q}`, PaginaConversa, { token });
  },
  mandarMensagem: (token: string, igrejaId: string, ministerioId: string, texto: string, respostaA?: string, enquete?: { opcoes: string[]; multipla: boolean; prazoHoras?: number }) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa`, MensagemConversa, { metodo: 'POST', corpo: { texto, ...(respostaA ? { respostaA } : {}), ...(enquete ? { enquete } : {}) }, token }),
  votarEnquete: (token: string, igrejaId: string, mensagemId: string, opcoes: number[]) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/voto`, EnqueteDaMensagem, { metodo: 'POST', corpo: { opcoes }, token }),
  faltamVotar: (token: string, igrejaId: string, mensagemId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/enquete/faltam`, FaltamVotar, { token }),
  lembrarEnquete: (token: string, igrejaId: string, mensagemId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/enquete/lembrar`, z.object({ avisados: z.number() }), { metodo: 'POST', token }),
  encerrarEnquete: (token: string, igrejaId: string, mensagemId: string, encerrada: boolean, prazoHoras?: number | null) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/enquete`, EnqueteDaMensagem, { metodo: 'PATCH', corpo: { encerrada, ...(prazoHoras !== undefined ? { prazoHoras } : {}) }, token }),
  minhasEnquetesFechadas: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/enquetes-fechadas`, ListaMinhasEnquetesFechadas, { token }),
  enquetesSemMeuVoto: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/enquetes`, ListaEnquetesSemMeuVoto, { token }),
  oracoesParaMim: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/oracao`, OracoesParaMim, { token }),
  pedidosOracao: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/oracao`, ListaPedidosOracao, { token }),
  pedirOracao: (token: string, igrejaId: string, ministerioId: string, texto: string, soLideranca: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/oracao`, PedidoOracao, { metodo: 'POST', corpo: { texto, soLideranca }, token }),
  marcarPedidoOracao: (token: string, igrejaId: string, ministerioId: string, pedidoId: string, respondido: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/oracao/${pedidoId}`, PedidoOracao, { metodo: 'PATCH', corpo: { respondido }, token }),
  apagarPedidoOracao: (token: string, igrejaId: string, ministerioId: string, pedidoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/oracao/${pedidoId}`, z.null(), { metodo: 'DELETE', token }),
  orei: (token: string, igrejaId: string, ministerioId: string, pedidoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/oracao/${pedidoId}/orei`, Orei, { metodo: 'POST', token }),
  atencaoDosMinisterios: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios-atencao`, AtencaoDosMinisterios, { token }),
  equipamentos: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos`, ListaEquipamentos, { token }),
  cadastrarEquipamento: (token: string, igrejaId: string, ministerioId: string, corpo: CadastrarEquipamento) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos`, Equipamento, { metodo: 'POST', corpo, token }),
  mudarEquipamento: (token: string, igrejaId: string, ministerioId: string, equipamentoId: string, corpo: MudarEquipamento) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos/${equipamentoId}`, Equipamento, { metodo: 'PATCH', corpo, token }),
  avisarDefeito: (token: string, igrejaId: string, ministerioId: string, equipamentoId: string, nota: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos/${equipamentoId}/defeito`, Equipamento, { metodo: 'POST', corpo: { nota }, token }),
  compras: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/compras`, ListaComprasMinisterio, { token }),
  pedirCompra: (token: string, igrejaId: string, ministerioId: string, corpo: PedirCompra) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/compras`, CompraMinisterio, { metodo: 'POST', corpo, token }),
  mudarCompra: (token: string, igrejaId: string, ministerioId: string, compraId: string, corpo: MudarCompra) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/compras/${compraId}`, CompraMinisterio, { metodo: 'PATCH', corpo, token }),
  apagarCompra: (token: string, igrejaId: string, ministerioId: string, compraId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/compras/${compraId}`, z.null(), { metodo: 'DELETE', token }),
  equipamentoRevisado: (token: string, igrejaId: string, ministerioId: string, equipamentoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos/${equipamentoId}/revisado`, Equipamento, { metodo: 'POST', token }),
  apagarEquipamento: (token: string, igrejaId: string, ministerioId: string, equipamentoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos/${equipamentoId}`, z.null(), { metodo: 'DELETE', token }),
  relatorioDoMes: (token: string, igrejaId: string, ministerioId: string, mes: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/relatorio-mes?mes=${mes}`, RelatorioMesMinisterio, { token }),
  meusPassos: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/passos`, PassosPendentes, { token }),
  passosMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos`, ListaPassosMinisterio, { token }),
  passosDasPessoas: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos/pessoas`, PassosDasPessoas, { token }),
  criarPasso: (token: string, igrejaId: string, ministerioId: string, titulo: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos`, PassoMinisterio, { metodo: 'POST', corpo: { titulo }, token }),
  copiarPassos: (token: string, igrejaId: string, ministerioId: string, deMinisterioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos/copiar`, ListaPassosMinisterio, { metodo: 'POST', corpo: { deMinisterioId }, token }),
  mudarPasso: (token: string, igrejaId: string, ministerioId: string, passoId: string, corpo: MudarPasso) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos/${passoId}`, PassoMinisterio, { metodo: 'PATCH', corpo, token }),
  apagarPasso: (token: string, igrejaId: string, ministerioId: string, passoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos/${passoId}`, z.null(), { metodo: 'DELETE', token }),
  marcarPasso: (token: string, igrejaId: string, ministerioId: string, passoId: string, feito: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/passos/${passoId}/feito`, PassoMinisterio, { metodo: feito ? 'PUT' : 'DELETE', token }),
  metasMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/metas`, ListaMetasMinisterio, { token }),
  criarMeta: (token: string, igrejaId: string, ministerioId: string, corpo: CriarMeta) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/metas`, MetaMinisterio, { metodo: 'POST', corpo, token }),
  mudarMeta: (token: string, igrejaId: string, ministerioId: string, metaId: string, corpo: MudarMeta) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/metas/${metaId}`, MetaMinisterio, { metodo: 'PATCH', corpo, token }),
  apagarMeta: (token: string, igrejaId: string, ministerioId: string, metaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/metas/${metaId}`, z.null(), { metodo: 'DELETE', token }),
  obrigados: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/obrigados`, ListaObrigados, { token }),
  agradecer: (token: string, igrejaId: string, ministerioId: string, corpo: Agradecer) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/obrigados`, Obrigado, { metodo: 'POST', corpo, token }),
  apagarObrigado: (token: string, igrejaId: string, ministerioId: string, obrigadoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/obrigados/${obrigadoId}`, z.null(), { metodo: 'DELETE', token }),
  obrigadosParaMim: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/obrigados`, ObrigadosParaMim, { token }),
  obrigadosVistos: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/obrigados/vistos`, z.null(), { metodo: 'PUT', token }),
  comprasEsperando: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/compras-esperando`, ComprasEsperando, { token }),
  sugestoesNovas: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/sugestoes-novas`, SugestoesNovas, { token }),
  sugestoesMinisterio: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/sugestoes`, ListaSugestoesMinisterio, { token }),
  mandarSugestao: (token: string, igrejaId: string, ministerioId: string, texto: string, anonima: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/sugestoes`, SugestaoMandada, { metodo: 'POST', corpo: { texto, anonima }, token }),
  marcarSugestao: (token: string, igrejaId: string, ministerioId: string, sugestaoId: string, lida: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/sugestoes/${sugestaoId}`, z.null(), { metodo: 'PATCH', corpo: { lida }, token }),
  apagarSugestao: (token: string, igrejaId: string, ministerioId: string, sugestaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/sugestoes/${sugestaoId}`, z.null(), { metodo: 'DELETE', token }),
  minhasSalvas: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/salvas`, ListaMensagensSalvas, { token }),
  salvarMensagem: (token: string, igrejaId: string, mensagemId: string, salva: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/salva`, SalvarMensagem, { metodo: 'PUT', corpo: { salva }, token }),
  minhasMencoes: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/eu/mencoes`, ListaMencoes, { token }),
  enquetesDaConversa: (token: string, igrejaId: string, ministerioId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa/enquetes`, EnquetesDaConversa, { token }),
  buscarNaConversa: (token: string, igrejaId: string, ministerioId: string, q: string) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa/busca?q=${encodeURIComponent(q)}`, BuscaConversa, { token }),
  fixarMensagem: (token: string, igrejaId: string, ministerioId: string, mensagemId: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/conversa/fixada`, MensagemFixada, { metodo: 'PUT', corpo: { mensagemId }, token }),
  reagirRecado: (token: string, igrejaId: string, recadoId: string, emoji: EmojiReacao) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}/reacao`, ReacoesDoRecado, { metodo: 'POST', corpo: { emoji }, token }),
  reagir: (token: string, igrejaId: string, mensagemId: string, emoji: EmojiReacao) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/reacao`, ReacoesDaMensagem, { metodo: 'POST', corpo: { emoji }, token }),
  editarMensagem: (token: string, igrejaId: string, mensagemId: string, texto: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}`, MensagemConversa, { metodo: 'PATCH', corpo: { texto }, token }),
  apagarMensagem: (token: string, igrejaId: string, mensagemId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}`, z.null(), { metodo: 'DELETE', token }),
  denunciarMensagem: (token: string, igrejaId: string, mensagemId: string, motivo?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/conversa/${mensagemId}/denuncia`, DenunciaFeita, { metodo: 'POST', corpo: { motivo: motivo || undefined }, token }),
  denuncias: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/denuncias`, ListaDenuncias, { token }),
  resolverDenuncia: (token: string, igrejaId: string, mensagemId: string, apagar: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/denuncias/${mensagemId}/resolver`, z.null(), { metodo: 'POST', corpo: { apagar }, token }),
  silenciar: (token: string, igrejaId: string, usuarioId: string, silenciado: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/silenciados/${usuarioId}`, z.null(), { metodo: silenciado ? 'PUT' : 'DELETE', token }),
  recados: (token: string, igrejaId: string, filtro: { busca?: string; antes?: string; ministerioId?: string } = {}) => {
    const q = new URLSearchParams(Object.entries(filtro).filter((e): e is [string, string] => !!e[1])).toString();
    return pedir(`/v1/igrejas/${igrejaId}/recados${q ? `?${q}` : ''}`, ListaRecados, { token });
  },
  marcarRecadosLidos: (token: string, igrejaId: string, ids: string[]) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/lidos`, z.object({ marcados: z.number() }), { metodo: 'POST', corpo: { ids }, token }),
  lembrarRecado: (token: string, igrejaId: string, recadoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}/lembrar`, z.object({ avisados: z.number() }), { metodo: 'POST', token }),
  leiturasDoRecado: (token: string, igrejaId: string, recadoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}/leituras`, LeiturasDoRecado, { token }),
  criarRecado: (token: string, igrejaId: string, texto: string, fixado: boolean, avisarPorEmail: boolean, publicarEm?: string, ministerioId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/recados`, Recado, { metodo: 'POST', corpo: { texto, fixado, avisarPorEmail, ...(publicarEm ? { publicarEm } : {}), ...(ministerioId ? { ministerioId } : {}) }, token }),
  fixarRecado: (token: string, igrejaId: string, recadoId: string, fixado: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}`, z.object({ fixado: z.boolean() }), { metodo: 'PATCH', corpo: { fixado }, token }),
  alterarRecado: (token: string, igrejaId: string, recadoId: string, corpo: { texto?: string; publicarEm?: string | null }) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}`, RecadoAlterado, { metodo: 'PATCH', corpo, token }),
  apagarRecado: (token: string, igrejaId: string, recadoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/recados/${recadoId}`, z.null(), { metodo: 'DELETE', token }),
  relatorioEscala: (token: string, igrejaId: string, dias: number, ministerioId?: string | null) =>
    pedir(`/v1/igrejas/${igrejaId}/relatorio-escala?dias=${dias}${ministerioId ? `&ministerioId=${ministerioId}` : ''}`, RelatorioEscala, { token }),
  relatorioMusicas: (token: string, igrejaId: string, dias: number) =>
    pedir(`/v1/igrejas/${igrejaId}/relatorio-musicas?dias=${dias}`, RelatorioMusicas, { token }),
  gerarCultos: (token: string, igrejaId: string, ministerioId: string, semanas: number, escalar: boolean, rascunho: boolean) =>
    pedir(`/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/cultos/gerar`, CultosGerados,
      { metodo: 'POST', corpo: { semanas, escalar, rascunho }, token }),
  substitutos: (token: string, igrejaId: string, cultoId: string, funcao: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/substitutos?funcao=${encodeURIComponent(funcao)}`, Substitutos, { token }),
  sugestaoEscala: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/sugestao`, SugestaoEscala, { token }),
  indisponiveisNoCulto: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/indisponiveis`, IndisponiveisNoCulto, { token }),
  agenda: (token: string) => pedir('/v1/eu/agenda', LinkAgenda, { token }),
  novoLinkAgenda: (token: string) => pedir('/v1/eu/agenda', LinkAgenda, { metodo: 'POST', token }),
  desligarAgenda: (token: string) => pedir('/v1/eu/agenda', LinkAgenda, { metodo: 'DELETE', token }),
  meuPlano: (token: string) => pedir('/v1/eu/assinatura', MeuPlano, { token }),
  assinarIndividual: (token: string) => pedir('/v1/eu/assinatura', PaginaDePagamento, { metodo: 'POST', token }),
  meuPortal: (token: string, acao: AbrirPortal['acao']) => pedir('/v1/eu/assinatura/portal', PaginaDePagamento, { metodo: 'POST', corpo: { acao }, token }),
  conferirMeuPlano: (token: string) => pedir('/v1/eu/assinatura/conferir', MeuPlano, { metodo: 'POST', token }),
  assinatura: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/assinatura`, PlanoDaIgreja, { token }),
  assinarPlano: (token: string, igrejaId: string, plano: IdPlanoIgreja) =>
    pedir(`/v1/igrejas/${igrejaId}/assinatura`, PaginaDePagamento, { metodo: 'POST', corpo: { plano }, token }),
  portalAssinatura: (token: string, igrejaId: string, acao: AbrirPortal['acao']) =>
    pedir(`/v1/igrejas/${igrejaId}/assinatura/portal`, PaginaDePagamento, { metodo: 'POST', corpo: { acao }, token }),
  conferirAssinatura: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/assinatura/conferir`, PlanoDaIgreja, { metodo: 'POST', token }),
  agendaIgreja: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/agenda`, LinkAgenda, { token }),
  novoLinkAgendaIgreja: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/agenda`, LinkAgenda, { metodo: 'POST', token }),
  desligarAgendaIgreja: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/agenda`, LinkAgenda, { metodo: 'DELETE', token }),
  definirAvisos: (token: string, email: boolean) =>
    pedir('/v1/eu/avisos', PreferenciasAvisos, { metodo: 'PUT', corpo: { email }, token }),
  // ---------- Músicas, versões e repertórios prontos ----------
  lerLink: (token: string, url: string) => pedir(`/v1/links/dados?url=${encodeURIComponent(url)}`, DadosDoLink, { token }),
  musica: (token: string, igrejaId: string, id: string) => pedir(`/v1/igrejas/${igrejaId}/musicas/${id}`, Musica, { token }),
  criarMusica: (token: string, igrejaId: string, corpo: CriarMusicaIgreja) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas`, Musica, { metodo: 'POST', corpo, token }),
  vezesDaMusica: (token: string, igrejaId: string, id: string) => pedir(`/v1/igrejas/${igrejaId}/musicas/${id}/vezes`, VezesDaMusica, { token }),
  minhasAnotacoes: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/anotacoes`, ListaAnotacoes, { token }),
  anotar: (token: string, igrejaId: string, id: string, texto: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}/anotacao`, AnotacaoMusica, { metodo: 'PUT', corpo: { texto }, token }),
  definirSituacao: (token: string, igrejaId: string, id: string, situacao: SituacaoMusica | null) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}/situacao`, Musica, { metodo: 'PUT', corpo: { situacao }, token }),
  sugerirMusica: (token: string, igrejaId: string, id: string, recado: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}/sugestao`, Musica, { metodo: 'PUT', corpo: { recado }, token }),
  tirarSugestao: (token: string, igrejaId: string, id: string, todas = false) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}/sugestao${todas ? '?todas=1' : ''}`, Musica, { metodo: 'DELETE', token }),
  criarMusicasEmLote: (token: string, igrejaId: string, itens: CriarMusicasEmLote['itens']) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/lote`, MusicasCriadas, { metodo: 'POST', corpo: { itens }, token }),
  alterarMusica: (token: string, igrejaId: string, id: string, corpo: SalvarMusica) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}`, Musica, { metodo: 'PUT', corpo, token }),
  marcarMomentos: (token: string, igrejaId: string, mudancas: MarcarMomentos['mudancas']) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/momentos`, MomentosMarcados, { metodo: 'PUT', corpo: { mudancas }, token }),
  /** Junta a repetida na que fica. A repetida é apagada. */
  juntarMusicas: (token: string, igrejaId: string, ficaId: string, repetidaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${ficaId}/juntar`, Musica, { metodo: 'POST', corpo: { repetidaId }, token }),
  apagarMusica: (token: string, igrejaId: string, id: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${id}`, z.null(), { metodo: 'DELETE', token }),
  /** Cria a versão (sem versaoId) ou altera a que já existe. */
  salvarVersao: (token: string, igrejaId: string, musicaId: string, corpo: SalvarVersao, versaoId?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes${versaoId ? `/${versaoId}` : ''}`, Musica,
      { metodo: versaoId ? 'PUT' : 'POST', corpo, token }),
  apagarVersao: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}`, Musica, { metodo: 'DELETE', token }),
  repertorios: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/repertorios?limite=100`, ListaRepertorios, { token }),
  /** Cria o repertório pronto (sem id) ou altera o que já existe. */
  salvarRepertorio: (token: string, igrejaId: string, corpo: SalvarRepertorio, id?: string) =>
    pedir(`/v1/igrejas/${igrejaId}/repertorios${id ? `/${id}` : ''}`, Repertorio, { metodo: id ? 'PUT' : 'POST', corpo, token }),
  apagarRepertorio: (token: string, igrejaId: string, id: string) =>
    pedir(`/v1/igrejas/${igrejaId}/repertorios/${id}`, z.null(), { metodo: 'DELETE', token }),
  // ---------- Prontidão ----------
  prontidao: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/prontidao`, ProntidaoCulto, { token }),
  marcarPreparo: (token: string, igrejaId: string, musicaId: string, estado: EstadoPreparo) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/preparo`, Preparo, { metodo: 'PUT', corpo: { estado }, token }),
  // ---------- Banco da comunidade ----------
  publicacoes: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/publicacoes`, ListaPublicacoes, { token }),
  enviarParaComunidade: (token: string, igrejaId: string, musicaId: string, corpo: EnviarParaComunidade) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/publicacao`, Publicacao, { metodo: 'POST', corpo, token }),
  retirarPublicacao: (token: string, igrejaId: string, id: string) =>
    pedir(`/v1/igrejas/${igrejaId}/publicacoes/${id}/retirada`, z.object({ feito: z.literal(true) }), { metodo: 'POST', corpo: {}, token }),
  denunciarMusica: (token: string, musicaId: string, motivo: string) =>
    pedir(`/v1/musicas/${musicaId}/denuncias`, z.object({ feito: z.literal(true) }), { metodo: 'POST', corpo: { motivo }, token }),
  // ---------- Letra com cifra da igreja e pedidos de retirada ----------
  letra: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/letra`, Letra, { token }),
  letrasAnteriores: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/letra/anteriores`, ListaLetrasAnteriores, { token }),
  salvarLetra: (token: string, igrejaId: string, musicaId: string, versaoId: string, corpo: SalvarLetra) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/letra`, Letra, { metodo: 'PUT', corpo, token }),
  apagarLetra: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/letra`, z.null(), { metodo: 'DELETE', token }),
  /** Junta as páginas: a cópia sai inteira ou não sai. */
  letrasDaIgreja: async (token: string, igrejaId: string): Promise<Letra[]> => {
    const todas: Letra[] = [];
    let depois: string | null = null;
    do {
      const p: PaginaLetras = await pedir(`/v1/igrejas/${igrejaId}/letras${depois ? `?depois=${depois}` : ''}`, PaginaLetras, { token });
      todas.push(...p.itens);
      depois = p.depois;
    } while (depois);
    return todas;
  },
  acharPelaLetra: (token: string, igrejaId: string, trecho: string) =>
    pedir(`/v1/igrejas/${igrejaId}/letras/busca?trecho=${encodeURIComponent(trecho)}`, ListaAchadasNaLetra, { token }),
  versoesComLetra: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/letras/versoes`, VersoesComLetra, { token }),
  letrasDoCulto: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/letras`, ListaLetras, { token }),
  partituras: (token: string, igrejaId: string, musicaId: string, versaoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/partituras`, ListaPartituras, { token }),
  partiturasDoCulto: (token: string, igrejaId: string, cultoId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/partituras`, ListaPartituras, { token }),
  anexarPartitura: (token: string, igrejaId: string, musicaId: string, versaoId: string, corpo: AnexarPartitura) =>
    pedir(`/v1/igrejas/${igrejaId}/musicas/${musicaId}/versoes/${versaoId}/partituras`, Partitura, { metodo: 'POST', corpo, token }),
  apagarPartitura: (token: string, igrejaId: string, id: string) => pedir(`/v1/igrejas/${igrejaId}/partituras/${id}`, z.null(), { metodo: 'DELETE', token }),
  arquivoDaPartitura: async (token: string, igrejaId: string, id: string): Promise<Blob> => {
    const r = await chamar(`/v1/igrejas/${igrejaId}/partituras/${id}/arquivo`, { token });
    return r.blob();
  },
  imagensTelao: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/telao/imagens`, ListaImagensTelao, { token }),
  guardarImagemTelao: (token: string, igrejaId: string, corpo: EnviarImagemTelao) =>
    pedir(`/v1/igrejas/${igrejaId}/telao/imagens`, ImagemTelao, { metodo: 'POST', corpo, token }),
  apagarImagemTelao: (token: string, igrejaId: string, id: string) => pedir(`/v1/igrejas/${igrejaId}/telao/imagens/${id}`, z.null(), { metodo: 'DELETE', token }),
  arquivoDaImagemTelao: async (token: string, igrejaId: string, id: string): Promise<Blob> => {
    const r = await chamar(`/v1/igrejas/${igrejaId}/telao/imagens/${id}/arquivo`, { token });
    return r.blob();
  },
  comandarTelao: (token: string, igrejaId: string, cultoId: string, corpo: ComandarTelao) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/telao`, EstadoTelao, { metodo: 'PUT', corpo, token }),
  verTelao: (token: string, igrejaId: string, cultoId: string, vista: string | undefined, sinal: AbortSignal) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/telao${vista ? `?vista=${vista}` : ''}`, EstadoTelao, { token, sinal }),
  hora: (sinal?: AbortSignal) => pedir('/v1/hora', Hora, { sinal }),
  comandarBanda: (token: string, igrejaId: string, cultoId: string, corpo: ComandarBanda) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/banda`, EstadoBanda, { metodo: 'PUT', corpo, token }),
  mandarSinal: (token: string, igrejaId: string, cultoId: string, corpo: MandarSinal) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/sinal`, EstadoSinal, { metodo: 'PUT', corpo, token }),
  verSinal: (token: string, igrejaId: string, cultoId: string, vista: string | undefined, sinal: AbortSignal) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/sinal${vista ? `?vista=${vista}` : ''}`, EstadoSinal, { token, sinal }),
  verBanda: (token: string, igrejaId: string, cultoId: string, vista: string | undefined, sinal: AbortSignal) =>
    pedir(`/v1/igrejas/${igrejaId}/cultos/${cultoId}/banda${vista ? `?vista=${vista}` : ''}`, EstadoBanda, { token, sinal }),
  buscarMusicas: (token: string, termo: string) => pedir(`/v1/musicas/busca?termo=${encodeURIComponent(termo)}`, ListaMusicasEncontradas, { token }),
  pedirRetirada: (corpo: PedirRetirada) => pedir('/v1/direitos/pedidos', z.object({ feito: z.literal(true) }), { metodo: 'POST', corpo }),
  pedidosRetirada: (token: string) => pedir('/v1/revisao/pedidos', ListaPedidosRetirada, { token }),
  procurarLetras: (token: string, titulo: string) => pedir(`/v1/revisao/letras?titulo=${encodeURIComponent(titulo)}`, ListaLetrasEncontradas, { token }),
  decidirRetirada: (token: string, id: string, corpo: DecidirRetirada) =>
    pedir(`/v1/revisao/pedidos/${id}`, z.object({ feito: z.literal(true) }), { metodo: 'POST', corpo, token }),
  souRevisor: (token: string) => pedir('/v1/revisao/acesso', z.object({ revisor: z.boolean() }), { token }),
  meuAvisoDaAula: (token: string, aulaId: string) => pedir(`/v1/aulas/${aulaId}/aviso`, MeuAvisoDaAula, { token }),
  avisarErroNaAula: (token: string, aulaId: string, texto: string) =>
    pedir(`/v1/aulas/${aulaId}/aviso`, MeuAvisoDaAula, { metodo: 'POST', corpo: { texto }, token }),
  avisosDeAulas: (token: string) => pedir('/v1/revisao/aulas', AvisosDeAulas, { token }),
  resolverAvisoDaAula: (token: string, id: string, resposta: string) =>
    pedir(`/v1/revisao/aulas/${id}`, z.null(), { metodo: 'POST', corpo: { resposta }, token }),
  qualidadeNotas: (token: string) => pedir('/v1/revisao/qualidade-notas', QualidadeNotas, { token }),
  cidades: (token: string, busca: string) => pedir(`/v1/cidades?busca=${encodeURIComponent(busca)}`, ListaCidades, { token }),
  cidadePerto: (token: string, corpo: Posicao) => pedir('/v1/cidades/perto', Cidade, { metodo: 'POST', corpo, token }),
  minhaRede: (token: string) => pedir('/v1/rede/eu', MinhaRede, { token }),
  dizerIdadeNaRede: (token: string, nascimento: string) => pedir('/v1/rede/idade', MinhaRede, { metodo: 'PUT', corpo: { nascimento }, token }),
  salvarMinhaRede: (token: string, corpo: SalvarPerfilRede) => pedir('/v1/rede/eu', MinhaRede, { metodo: 'PUT', corpo, token }),
  buscarNaRede: (token: string, corpo: BuscarMusicos) => pedir('/v1/rede/buscar', ListaMusicosPerto, { metodo: 'POST', corpo, token }),
  convitesDaRede: (token: string) => pedir('/v1/rede/convites', ListaConvitesRede, { token }),
  convidarNaRede: (token: string, corpo: CriarConviteRede) => pedir('/v1/rede/convites', ConviteRede, { metodo: 'POST', corpo, token }),
  conviteDaRede: (token: string, id: string) => pedir(`/v1/rede/convites/${id}`, ConviteAberto, { token }),
  responderNaRede: (token: string, id: string, corpo: ResponderConviteRede) => pedir(`/v1/rede/convites/${id}/resposta`, ConviteRede, { metodo: 'POST', corpo, token }),
  escreverNoConvite: (token: string, id: string, texto: string) => pedir(`/v1/rede/convites/${id}/mensagens`, z.object({ mensagens: z.array(MensagemRede) }), { metodo: 'POST', corpo: { texto }, token }),
  minhasVagas: (token: string) => pedir('/v1/rede/vagas', ListaVagasRede, { token }),
  buscarVagas: (token: string, corpo: BuscarVagas) => pedir('/v1/rede/vagas/buscar', ListaVagasRede, { metodo: 'POST', corpo, token }),
  abrirVaga: (token: string, corpo: AbrirVaga) => pedir('/v1/rede/vagas', VagaCriada, { metodo: 'POST', corpo, token }),
  vagaDaRede: (token: string, id: string) => pedir(`/v1/rede/vagas/${id}`, VagaRedeAberta, { token }),
  mudarVaga: (token: string, id: string, aberta: boolean) => pedir(`/v1/rede/vagas/${id}`, VagaRedeAberta, { metodo: 'PUT', corpo: { aberta }, token }),
  oferecerNaVaga: (token: string, id: string, corpo: OferecerNaVaga) => pedir(`/v1/rede/vagas/${id}/ofertas`, ConviteRede, { metodo: 'POST', corpo, token }),
  avaliarNaRede: (token: string, id: string, corpo: AvaliarNaRede) => pedir(`/v1/rede/convites/${id}/avaliacao`, ConviteRede, { metodo: 'POST', corpo, token }),
  responderAvaliacaoNaRede: (token: string, id: string, texto: string) => pedir(`/v1/rede/convites/${id}/avaliacao/resposta`, ConviteRede, { metodo: 'POST', corpo: { texto }, token }),
  avaliacoesNaRede: (token: string, usuarioId: string) => pedir(`/v1/rede/pessoas/${usuarioId}/avaliacoes`, AvaliacoesDaPessoa, { token }),
  bloqueadosNaRede: (token: string) => pedir('/v1/rede/bloqueios', ListaBloqueados, { token }),
  bloquearNaRede: (token: string, usuarioId: string, bloqueado: boolean) => pedir('/v1/rede/bloqueios', z.null(), { metodo: 'PUT', corpo: { usuarioId, bloqueado }, token }),
  denunciarNaRede: (token: string, corpo: DenunciarNaRede) => pedir('/v1/rede/denuncias', z.null(), { metodo: 'POST', corpo, token }),
  denunciasDaRede: (token: string) => pedir('/v1/rede/denuncias', ListaDenunciasRede, { token }),
  decidirNaRede: (token: string, id: string, suspender: boolean) => pedir(`/v1/rede/denuncias/${id}/decisao`, z.null(), { metodo: 'POST', corpo: { suspender }, token }),
  revisao: (token: string) => pedir('/v1/revisao', FilaRevisao, { token }),
  decidirDenuncia: (token: string, id: string, retirar: boolean) =>
    pedir(`/v1/revisao/denuncias/${id}`, z.object({ feito: z.literal(true) }), { metodo: 'POST', corpo: { retirar }, token }),
};

/** Baixa um texto da API (planilha, folha para imprimir) com o login da pessoa. */
export async function baixarTexto(token: string, caminho: string): Promise<string> {
  const r = await fetch(`${API_URL}${caminho}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(tr('Não deu para baixar agora. Tente de novo.'));
  return r.text();
}
