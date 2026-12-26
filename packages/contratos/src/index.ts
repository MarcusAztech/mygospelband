/**
 * Contratos compartilhados entre API, app e site.
 * A API valida entrada e saída com estes esquemas e gera o OpenAPI a partir deles,
 * então o app e a documentação nunca divergem do servidor.
 */
import { ReacaoMensagem as ReacaoDoRecado } from './conversa.js';
import { montarRevisaoRapida } from './revisao-rapida.js';
import { camposDoEnvio } from './envio.js';
import { PecaBateria } from './batidas.js';
import { PraticaLivre } from './ouvido.js';
import { FichaMembro } from './ficha.js';
import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';
import { ItemRepertorio } from './musicas.js';
import { REGRA_FIXA } from './dias-fixos.js';

export * from './luz.js';
export * from './letra.js';
export * from './partitura.js';
export * from './musicas.js';
export * from './prontidao.js';
export * from './comunidade.js';
export * from './roteiro.js';
export * from './dias-fixos.js';
export * from './ouvido.js';
export * from './ritmo.js';
export * from './leitura.js';
export * from './pulso.js';
export * from './puxar.js';
export * from './qual-compasso.js';
export * from './mudar-tom.js';
export * from './escalas.js';
export * from './trocas-acordes.js';
export * from './dedilhado.js';
export * from './inversoes.js';
export * from './ligar-acordes.js';
export * from './treinos-rapidos.js';
export * from './instrumento-ensino.js';
export * from './aulas-indicadas.js';
export * from './voz.js';
export * from './aquecimento.js';
export * from './dicionario.js';
export * from './frases.js';
export * from './intervalos.js';
export * from './tirar-cifra.js';
export * from './numeros.js';
export * from './decorar.js';
export * from './tonica.js';
export * from './batidas.js';
export * from './graus.js';
export * from './vozes.js';
export * from './avisos-aula.js';
export * from './professor.js';
export * from './aniversario.js';
export * from './choques.js';
export * from './ficha.js';
export * from './escala-fixa.js';
export * from './pendencias.js';
export * from './convidados.js';
export * from './ministro.js';
export * from './push.js';
export * from './tarefas.js';
export * from './conta.js';
export * from './planos.js';
export * from './banda-ao-vivo.js';
export * from './sinal-da-banda.js';
export * from './partes.js';
export * from './letra-no-arranjo.js';
export * from './relogio.js';

export const Saude = z.object({
  situacao: z.enum(['ok', 'degradado']),
  versao: z.string(),
  banco: z.enum(['ok', 'fora']),
});
export type Saude = z.infer<typeof Saude>;

export const Erro = z.object({
  erro: z.string(),
  mensagem: z.string(),
});
export type Erro = z.infer<typeof Erro>;

// ---------- Login por e-mail com código ----------

export const PedirCodigo = z.object({
  email: z.email().max(254),
});
export type PedirCodigo = z.infer<typeof PedirCodigo>;

export const Entrar = z.object({
  email: z.email().max(254),
  codigo: z.string().regex(/^\d{6}$/, 'O código tem 6 números'),
  aparelho: z.string().max(120).optional(),
});
export type Entrar = z.infer<typeof Entrar>;

export const Usuario = z.object({
  id: z.uuid(),
  nome: z.string(),
  email: z.string(),
});
export type Usuario = z.infer<typeof Usuario>;

export const Sessao = z.object({
  token: z.string(),
  contaNova: z.boolean(),
  usuario: Usuario,
});
export type Sessao = z.infer<typeof Sessao>;

export const PapelMembro = z.enum(['lider', 'musico', 'aluno', 'professor', 'admin']);
export type PapelMembro = z.infer<typeof PapelMembro>;

export const Instrumento = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);
export type Instrumento = z.infer<typeof Instrumento>;

export const Eu = z.object({
  usuario: Usuario.extend({ avatar: z.string().nullable(), avisosEmail: z.boolean(), aniversario: z.string().nullable() }),
  igrejas: z.array(z.object({
    id: z.uuid(), nome: z.string(), papel: PapelMembro, cor: z.string().nullable(),
    /** O que eu toco nesta igreja (eu mesmo marco; o rodízio usa quando o culto não é de um ministério). */
    instrumentos: z.array(Instrumento),
    /** Até quantas vezes por mês eu topo ser escalado nesta igreja; nulo = sem limite. */
    maxPorMes: z.number().int().nullable(),
    /** "Quero tocar pelo menos N vezes por mês" nesta igreja; nulo = tanto faz. */
    minPorMes: z.number().int().nullable().optional(),
    /** "Vamos juntos": com quem desta igreja (ids de membro) eu prefiro ser escalado. */
    juntoCom: z.array(z.uuid()),
  })),
});
export type Eu = z.infer<typeof Eu>;

export const MudarNome = z.object({ nome: z.string().trim().min(2).max(80) });
export type MudarNome = z.infer<typeof MudarNome>;

export const MeusInstrumentos = z.object({
  instrumentos: z.array(Instrumento).max(7).refine((l) => new Set(l).size === l.length, { message: 'Instrumento repetido.' }),
});
export type MeusInstrumentos = z.infer<typeof MeusInstrumentos>;

export const MeuLimite = z.object({ maxPorMes: z.number().int().min(1).max(31).nullable() });
export type MeuLimite = z.infer<typeof MeuLimite>;

/** "Quero tocar pelo menos N vezes por mês": o rodízio põe na frente quem ainda não chegou nisso no mês. null = tanto faz. */
export const MeuMinimo = z.object({ minPorMes: z.number().int().min(1).max(31).nullable() });
export type MeuMinimo = z.infer<typeof MeuMinimo>;

/** Meu mês nesta igreja: em quantos encontros do mês (Brasília) estou, sem recusa e sem rascunho, e o que pedi (até / pelo menos). */
export const MeuMes = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/),
  encontros: z.number().int(),
  maxPorMes: z.number().int().nullable(),
  minPorMes: z.number().int().nullable(),
});
export type MeuMes = z.infer<typeof MeuMes>;

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const vezes = (n: number) => (n === 1 ? '1 encontro' : `${n} encontros`);

/** "Em dezembro você está em 2 encontros. Você pediu pelo menos 3: a liderança vê e o rodízio põe você na frente." */
export function fraseDoMeuMes(m: MeuMes): string {
  const nome = NOMES_MES[Number(m.mes.slice(5, 7)) - 1] ?? m.mes;
  const base = m.encontros === 0 ? `Em ${nome} você ainda não está em nenhum encontro.` : `Em ${nome} você está em ${vezes(m.encontros)}.`;
  if (m.maxPorMes !== null && m.encontros > m.maxPorMes) return `${base} Passa das ${m.maxPorMes} vezes que você topa: dá para pedir troca.`;
  if (m.maxPorMes !== null && m.encontros === m.maxPorMes) return `${base} Chegou no seu limite: o rodízio não põe você em mais nenhum.`;
  if (m.minPorMes !== null && m.encontros < m.minPorMes) return `${base} Você pediu pelo menos ${m.minPorMes}: o rodízio põe você na frente da fila.`;
  return base;
}

/** "Vamos juntos": até 5 pessoas da mesma igreja com quem eu prefiro ser escalado (família, carona). */
export const MeuJunto = z.object({
  membroIds: z.array(z.uuid()).max(5).refine((l) => new Set(l).size === l.length, { message: 'Pessoa repetida.' }),
});
export type MeuJunto = z.infer<typeof MeuJunto>;

// ---------- Igrejas, convites e membros ----------

export const CriarIgreja = z.object({
  nome: z.string().trim().min(3).max(120),
});
export type CriarIgreja = z.infer<typeof CriarIgreja>;

export const IgrejaCriada = z.object({ id: z.uuid(), nome: z.string(), subdominio: z.string() });
export type IgrejaCriada = z.infer<typeof IgrejaCriada>;

export const CriarConvite = z.object({
  papel: z.enum(['musico', 'aluno', 'professor']).default('musico'),
  validadeDias: z.number().int().min(1).max(30).default(7),
});
export type CriarConvite = z.infer<typeof CriarConvite>;

export const Convite = z.object({ codigo: z.string(), papel: PapelMembro, expiraEm: z.string() });
export type Convite = z.infer<typeof Convite>;

export const AceitarConvite = z.object({ codigo: z.string().trim().min(4).max(32) });
export type AceitarConvite = z.infer<typeof AceitarConvite>;


export const Membro = z.object({
  id: z.uuid(),
  usuarioId: z.uuid(),
  nome: z.string(),
  papel: PapelMembro,
  instrumentos: z.array(Instrumento),
  avatar: z.string().nullable(),
  /** Até quantas vezes por mês a pessoa topa ser escalada; nulo = sem limite. */
  maxPorMes: z.number().int().nullable(),
  /** Quer tocar pelo menos tantas vezes por mês; nulo = tanto faz. */
  minPorMes: z.number().int().nullable().optional(),
  /** Ministérios de que a pessoa participa, por nome (na lista de pessoas). Vazio = ainda não entrou em nenhum. */
  ministerios: z.array(z.string()).optional(),
});
export type Membro = z.infer<typeof Membro>;

export const ListaMembros = z.object({ itens: z.array(Membro) });
export type ListaMembros = z.infer<typeof ListaMembros>;

/** Liderança muda o papel de alguém. "admin" só quem já é admin pode dar. */
export const AlterarPapel = z.object({ papel: PapelMembro });
export type AlterarPapel = z.infer<typeof AlterarPapel>;

// ---------- Ministério: cultos, escala, repertório e indisponibilidade ----------

export const Confirmacao = z.enum(['pendente', 'confirmado', 'recusado']);
export type Confirmacao = z.infer<typeof Confirmacao>;

export const ItemEscala = z.object({
  id: z.uuid(),
  /** Vazio quando é convidado de fora. */
  membroId: z.uuid().nullable(),
  usuarioId: z.uuid().nullable(),
  nome: z.string(),
  avatar: z.string().nullable(),
  /** Alguém de fora da igreja, chamado pelo líder. */
  convidado: z.boolean(),
  /** Contato do convidado (só aparece para quem monta a escala). */
  contato: z.string().nullable(),
  funcao: z.string(),
  tom: z.string().nullable(),
  confirmacao: Confirmacao,
  /** O membro marcou indisponibilidade que cobre a data do culto. */
  indisponivel: z.boolean(),
  /** A pessoa não pode e ofereceu a vaga para outro membro assumir. */
  troca: z.object({ pedidaEm: z.iso.datetime({ offset: true }), recado: z.string().nullable() }).nullable(),
  /** Chamada da liderança depois do encontro: veio, faltou ou nulo (não marcada). */
  presente: z.boolean().nullable(),
  /** A pessoa marcou "até N vezes por mês" e este encontro passa disso. */
  passouDoLimite: z.boolean(),
  /** A pessoa está em outro encontro a menos de 3 horas deste: "Também está em Ensaio · Jovens às 19:00". */
  choque: z.string().nullable().optional(),
  /** "Vamos juntos": quem a pessoa costuma levar junto e não está neste encontro: "Costuma vir junto com Bia, que não está neste encontro". */
  semJunto: z.string().nullable().optional(),
  /** Está aqui pela escala fixa: tem lugar fixo nesta função neste dia ("todo 1º domingo do mês"). */
  fixo: z.string().nullable().optional(),
  /** Ainda não publicada: só a liderança recebe esta linha, e a pessoa não foi avisada. */
  rascunho: z.boolean().optional(),
  /** Aprendiz (estágio): toca junto com alguém da função para aprender; não ocupa vaga. */
  aprendiz: z.boolean().optional(),
  /** A pessoa marcou "Cheguei" no dia do encontro (hora). */
  chegouEm: z.iso.datetime({ offset: true }).nullable().optional(),
});
export type ItemEscala = z.infer<typeof ItemEscala>;

/** Tipo do encontro: culto, ensaio ou outro evento. */
export const TipoEvento = z.enum(['culto', 'ensaio', 'evento']);
export type TipoEvento = z.infer<typeof TipoEvento>;

export const Culto = z.object({
  id: z.uuid(),
  data: z.string(),
  local: z.string().nullable(),
  tipo: TipoEvento,
  titulo: z.string().nullable(),
  ministerioId: z.uuid().nullable(),
  /** Minutos antes do início em que a equipe chega (passagem de som). */
  chegadaMin: z.number().int().nullable().optional(),
  /** Recado da liderança para quem vai (roupa, o que levar...). */
  observacao: z.string().nullable().optional(),
  /** A liderança ainda está montando: há gente na escala que não foi publicada. */
  escalaEmRascunho: z.boolean().optional(),
  escala: z.array(ItemEscala),
  repertorio: z.array(ItemRepertorio),
});
export type Culto = z.infer<typeof Culto>;

export const ListaCultos = z.object({ itens: z.array(Culto) });
export type ListaCultos = z.infer<typeof ListaCultos>;

export const CriarCulto = z.object({
  data: z.iso.datetime({ offset: true }),
  local: z.string().trim().max(120).optional(),
  ministerioId: z.uuid().optional(),
  tipo: TipoEvento.optional(),
  titulo: z.string().trim().max(80).optional(),
  chegadaMin: z.number().int().min(0).max(240).optional(),
  observacao: z.string().trim().max(500).optional(),
});
export type CriarCulto = z.infer<typeof CriarCulto>;

/** Muda data, local, tipo, título, chegada ou recado. Os opcionais aceitam null para apagar. */
export const AlterarCulto = z.object({
  data: z.iso.datetime({ offset: true }).optional(),
  local: z.string().trim().max(120).nullable().optional(),
  tipo: TipoEvento.optional(),
  titulo: z.string().trim().max(80).nullable().optional(),
  chegadaMin: z.number().int().min(0).max(240).nullable().optional(),
  observacao: z.string().trim().max(500).nullable().optional(),
}).refine((c) => Object.values(c).some((v) => v !== undefined), { message: 'Diga o que mudar.' });
export type AlterarCulto = z.infer<typeof AlterarCulto>;

export const Escalar = z.object({
  /** Membro da igreja. Sem ele, informe o convidado de fora. */
  membroId: z.uuid().optional(),
  convidado: z.object({
    nome: z.string().trim().min(2).max(80),
    contato: z.string().trim().max(120).optional(),
  }).optional(),
  funcao: z.string().trim().min(2).max(60),
  tom: z.string().trim().max(8).optional(),
  /** true = só a liderança vê até publicar; false = avisa a pessoa. Sem o campo, segue o que já está no encontro. */
  rascunho: z.boolean().optional(),
  /** Entra como aprendiz (estágio): acompanha a função sem ocupar a vaga. */
  aprendiz: z.boolean().optional(),
}).refine((e) => !!e.membroId !== !!e.convidado, { message: 'Informe o membro ou o convidado (um dos dois).' });
export type Escalar = z.infer<typeof Escalar>;

/** Tira do rascunho a escala destes encontros e avisa quem entrou. */
export const PublicarEscala = z.object({ cultoIds: z.array(z.uuid()).min(1).max(100) });
export type PublicarEscala = z.infer<typeof PublicarEscala>;
export const EscalaPublicada = z.object({
  /** Encontros que tinham rascunho. */
  encontros: z.number().int(),
  /** Pessoas publicadas, contando uma vez por encontro. */
  pessoas: z.number().int(),
});
export type EscalaPublicada = z.infer<typeof EscalaPublicada>;

/** O encontro como a banda vê: sem quem ainda está em rascunho. Para o que sai do app (planilha, folha, grupo). */
export function soPublicado(culto: Culto): Culto {
  return { ...culto, escala: culto.escala.filter((e) => !e.rascunho) };
}

export const ConfirmarEscala = z.object({ confirmacao: z.enum(['confirmado', 'recusado']) });
export type ConfirmarEscala = z.infer<typeof ConfirmarEscala>;

export const Indisponibilidade = z.object({
  id: z.uuid(),
  inicio: z.string(),
  fim: z.string(),
  /** Dia fixo ("FREQ=WEEKLY;BYDAY=SU"): inicio/fim são a primeira vez e o horário do dia. Nulo = período comum. */
  recorrencia: z.string().nullable(),
});
export type Indisponibilidade = z.infer<typeof Indisponibilidade>;

export const CriarIndisponibilidade = z.object({
  inicio: z.iso.datetime({ offset: true }),
  fim: z.iso.datetime({ offset: true }),
  /** Para repetir: FREQ=WEEKLY;BYDAY=SU, FREQ=MONTHLY;BYDAY=1SU (1º a 4º) ou FREQ=MONTHLY;BYDAY=-1SU (último). */
  recorrencia: z.string().regex(REGRA_FIXA, 'Regra de repetição não aceita').optional(),
  /** Só liderança: marcar por outra pessoa da igreja (avisou por WhatsApp, não usa o app). Sem isso, é para mim. */
  membroId: z.uuid().optional(),
}).refine((v) => new Date(v.fim) > new Date(v.inicio), { message: 'O fim precisa ser depois do início', path: ['fim'] })
  .refine((v) => !v.recorrencia || new Date(v.fim).getTime() - new Date(v.inicio).getTime() < 24 * 3600_000,
    { message: 'Num dia fixo, o horário cabe num dia só', path: ['fim'] });
export type CriarIndisponibilidade = z.infer<typeof CriarIndisponibilidade>;

export const ListaIndisponibilidades = z.object({ itens: z.array(Indisponibilidade) });
export type ListaIndisponibilidades = z.infer<typeof ListaIndisponibilidades>;

/** Uma linha do histórico da igreja (auditoria), já em frase. */
export const ItemHistorico = z.object({
  id: z.uuid(),
  quando: z.string(),
  /** Quem fez. Nulo quando a conta foi apagada ou quando foi o próprio app (assinatura). */
  quem: z.object({ nome: z.string(), avatar: z.string().nullable() }).nullable(),
  /** O que aconteceu, em português, sem a pessoa (ex.: "escalou Ana em Teclado"). */
  frase: z.string(),
  acao: z.string(),
  entidade: z.string(),
  /** "api" = pelo app; "sistema" = pelo link do e-mail ou, na assinatura, pelo aviso do Stripe; "mcp" = por um assistente. */
  via: z.string(),
});
export type ItemHistorico = z.infer<typeof ItemHistorico>;

export const ListaHistorico = z.object({
  itens: z.array(ItemHistorico),
  /** Passe em "antes" para a próxima página; nulo quando acabou. */
  proximo: z.string().nullable(),
});
export type ListaHistorico = z.infer<typeof ListaHistorico>;

/** Escala sugerida por rodízio: quem tocou menos nos últimos 60 dias, sem quem não pode. */
export const SugestaoEscala = z.object({
  sugestoes: z.array(z.object({
    funcao: z.string(),
    membroId: z.uuid(),
    nome: z.string(),
    avatar: z.string().nullable(),
    /** Por que essa pessoa (ex.: "tocou 1 vez nos últimos 60 dias"). */
    motivo: z.string(),
  })),
  /** Funções da formação para as quais não sobrou ninguém. */
  semGente: z.array(z.string()),
  /** Para essas funções: gente livre da igreja que toca o instrumento e não está no ministério (até 3 por função). */
  deFora: z.array(z.object({ funcao: z.string(), membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), motivo: z.string() })).optional(),
});
export type SugestaoEscala = z.infer<typeof SugestaoEscala>;

/** Quem pode substituir numa função, em ordem de rodízio. */
export const Substitutos = z.object({
  itens: z.array(z.object({ membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), motivo: z.string() })),
});
export type Substitutos = z.infer<typeof Substitutos>;

/** Criar de uma vez os cultos das próximas semanas pelos encontros do ministério. */
export const GerarCultos = z.object({
  semanas: z.number().int().min(1).max(12).default(4),
  /** Já preenche a escala de cada culto novo pelo rodízio, em ordem de data. */
  escalar: z.boolean().default(false),
  /** Com "escalar": deixa em rascunho, sem avisar ninguém até publicar. */
  rascunho: z.boolean().default(false),
});
export type GerarCultos = z.infer<typeof GerarCultos>;

export const CultosGerados = z.object({
  /** Os cultos criados agora, com a escala (se pediu para escalar). */
  cultos: z.array(Culto),
  /** Datas que já tinham culto deste ministério e foram puladas. */
  jaExistiam: z.number().int(),
  /** Funções que ficaram sem ninguém, somando todos os cultos. */
  vagasSemGente: z.number().int(),
});
export type CultosGerados = z.infer<typeof CultosGerados>;

/** Preencher as vagas de todos os encontros do mês pelo rodízio, em rascunho. */
export const PreencherMes = z.object({
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM'),
  ministerioId: z.uuid().optional(),
});
export type PreencherMes = z.infer<typeof PreencherMes>;

export const MesPreenchido = z.object({
  /** Encontros futuros do mês que receberam alguém. */
  encontros: z.number().int(),
  /** Pessoas-função colocadas em rascunho, somando todos os encontros. */
  escalados: z.number().int(),
  /** Funções que ficaram sem ninguém livre, somando todos os encontros. */
  vagasSemGente: z.number().int(),
  /** Os encontros que ficaram com rascunho, para publicar de uma vez. */
  cultoIds: z.array(z.uuid()),
  /** Onde ficou faltando gente, para chamar alguém de fora ou pegar a vaga: um item por encontro. */
  semGente: z.array(z.object({
    cultoId: z.uuid(), data: z.iso.datetime({ offset: true }), funcoes: z.array(z.string()),
    /** Gente da igreja, fora do ministério, livre no dia e que toca essas funções (até 3 por função). */
    deFora: z.array(z.object({ funcao: z.string(), membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), motivo: z.string() })).optional(),
  })).optional(),
  /** Escala fixa que não entrou: a pessoa tem lugar fixo no encontro, mas não entrou: nao_pode = marcou que não pode; outro = limite do mês, outro encontro perto ou vaga já ocupada. */
  fixosFora: z.array(z.object({
    cultoId: z.uuid(), data: z.iso.datetime({ offset: true }), nome: z.string(), funcao: z.string(),
    motivo: z.enum(['nao_pode', 'outro']),
  })).optional(),
  /** Quem pediu "pelo menos N vezes por mês" e, mesmo depois de preencher, ficou abaixo disso no mês (contando a igreja toda). */
  abaixoDoMinimo: z.array(z.object({ membroId: z.uuid(), nome: z.string(), min: z.number().int(), tem: z.number().int() })).optional(),
});
export type MesPreenchido = z.infer<typeof MesPreenchido>;

/** Membros que marcaram que não podem tocar na data de um culto. */
export const IndisponiveisNoCulto = z.object({ membroIds: z.array(z.uuid()) });
export type IndisponiveisNoCulto = z.infer<typeof IndisponiveisNoCulto>;

// ---------- Ensino (teclado e bateria pelo MIDI; canto e cordas pelo microfone) ----------


/** Peças da bateria usadas nas levadas. */

/** Compassos que os exercícios de tempo sabem contar. */
export const CompassoExercicio = z.enum(['4/4', '3/4', '2/4', '5/4', '6/8', '12/8']);
export type CompassoExercicio = z.infer<typeof CompassoExercicio>;

/** Notas MIDI das cordas soltas, da mais grossa para a mais fina (violão: 40, 45, 50, 55, 59, 64). */
const Afinacao = z.array(z.number().int()).min(4).max(8);

/**
 * O mapa já aberto, com as repetições em separado. `tempo` é onde a parte começa. `acordes` são os da cifra da igreja
 * nesta parte, na ordem; a cifra não diz em que compasso cada um cai.
 */
const PartesDaMusica = z.array(z.object({
  nome: z.string(), tempo: z.number().int().min(0), compassos: z.number().int().min(1), observacao: z.string().optional(),
  acordes: z.array(z.string()).optional(),
})).min(1);

/**
 * Exercício que o app avalia na hora. Notas em número MIDI (60 = Dó central).
 * - notas: tocar a sequência, uma de cada vez.
 * - acorde: tocar as notas juntas.
 * - progressao: uma sequência de acordes.
 * - ritmo: tocar a nota no tempo do metrônomo.
 * - cantar: cantar as notas (microfone), com tolerância em cents. `melodia` soa junto, para treinar a segunda voz;
 *   `referencia` diz o que se ouve antes: cada nota (padrão), a frase inteira ou nenhuma.
 * - afinar: afinar corda por corda (microfone).
 * - cordas: sequência de notas no braço; corda 1 é a mais fina, casa 0 é a corda solta.
 * - cifras: um ou mais acordes; `casas` vai da corda mais grossa para a mais fina e null é corda que não soa.
 * - batida: tocar no tempo com a mão direita (baixo = para baixo). `tempo` conta em batidas a partir de 0.
 * - levada: bateria, cada golpe numa peça.
 * - musica: a música inteira, seguindo o mapa. Só os `golpes` contam; o que a pessoa toca a mais não desconta.
 * - musica-canto: a música inteira para quem canta. O app confere se cada nota segurada cai na `escala` do tom (classes 0 a 11),
 *   em qualquer oitava. Não conhece a melodia. `tonica` é a nota de referência.
 * - acompanhar: teclado, trocar de acorde no tempo. Vale qualquer inversão.
 * Em batida, levada e acompanhar, `compasso` é 4/4 quando não vem. No 6/8 e no 12/8 o tempo é a semínima pontuada, dividida em três.
 */
export const Exercicio = z.discriminatedUnion('tipo', [
  z.object({ id: z.string(), tipo: z.literal('notas'), instrucao: z.string(), notas: z.array(z.number().int()),
    /** O nome da música, quando as notas são um trecho dela: é a aplicação da aula. */
    trecho: z.string().optional() }),
  z.object({ id: z.string(), tipo: z.literal('acorde'), instrucao: z.string(), nome: z.string(), notas: z.array(z.number().int()) }),
  z.object({ id: z.string(), tipo: z.literal('progressao'), instrucao: z.string(),
    acordes: z.array(z.object({ nome: z.string(), notas: z.array(z.number().int()) })) }),
  z.object({ id: z.string(), tipo: z.literal('ritmo'), instrucao: z.string(), nota: z.number().int(), bpm: z.number().int(), batidas: z.number().int() }),
  z.object({ id: z.string(), tipo: z.literal('cantar'), instrucao: z.string(), notas: z.array(z.number().int()),
    toleranciaCents: z.number().int(), segundosPorNota: z.number(),
    melodia: z.array(z.number().int()).optional(), referencia: z.enum(['nota', 'frase', 'nenhuma']).optional() }),
  z.object({ id: z.string(), tipo: z.literal('afinar'), instrucao: z.string(), afinacao: Afinacao, toleranciaCents: z.number().int() }),
  z.object({ id: z.string(), tipo: z.literal('cordas'), instrucao: z.string(), afinacao: Afinacao,
    /** `legenda` aparece na vez da nota, como: G, polegar. */
    notas: z.array(z.object({ corda: z.number().int().min(1), casa: z.number().int().min(0).max(24), legenda: z.string().optional() })).min(1) }),
  z.object({ id: z.string(), tipo: z.literal('cifras'), instrucao: z.string(), afinacao: Afinacao,
    acordes: z.array(z.object({ nome: z.string(), casas: z.array(z.number().int().min(0).max(24).nullable()) })).min(1) }),
  z.object({ id: z.string(), tipo: z.literal('batida'), instrucao: z.string(), bpm: z.number().int(), tempos: z.number().int(), compasso: CompassoExercicio.optional(),
    golpes: z.array(z.object({ tempo: z.number().min(0), sentido: z.enum(['baixo', 'cima']).optional() })).min(1),
    /** O que soa a partir de cada tempo, da corda mais grossa para a mais fina: um acorde ou uma corda só. Sem ele, a aula vale para qualquer acorde. */
    acordes: z.array(z.object({ tempo: z.number(), nome: z.string(), casas: z.array(z.number().int().min(0).max(24).nullable()) })).min(1).optional() }),
  z.object({ id: z.string(), tipo: z.literal('levada'), instrucao: z.string(), bpm: z.number().int(), tempos: z.number().int(), compasso: CompassoExercicio.optional(),
    golpes: z.array(z.object({ tempo: z.number().min(0), peca: PecaBateria })).min(1) }),
  z.object({ id: z.string(), tipo: z.literal('musica'), instrucao: z.string(), bpm: z.number().int(), tempos: z.number().int(), compasso: CompassoExercicio,
    partes: PartesDaMusica,
    /** Com uma batida escolhida, cada golpe dela; sem ela, o tempo 1 de cada compasso. Na bateria, a levada. */
    golpes: z.array(z.object({ tempo: z.number().min(0), peca: PecaBateria.optional(), sentido: z.enum(['baixo', 'cima']).optional() })).min(1) }),
  z.object({ id: z.string(), tipo: z.literal('musica-canto'), instrucao: z.string(), bpm: z.number().int(), tempos: z.number().int(), compasso: CompassoExercicio,
    partes: PartesDaMusica, tom: z.string(), tonica: z.number().int(), escala: z.array(z.number().int().min(0).max(11)).min(1) }),
  z.object({ id: z.string(), tipo: z.literal('acompanhar'), instrucao: z.string(), bpm: z.number().int(), tempos: z.number().int(), compasso: CompassoExercicio.optional(),
    acordes: z.array(z.object({ nome: z.string(), notas: z.array(z.number().int()).min(1), tempo: z.number().min(0) })).min(1) }),
]);
export type Exercicio = z.infer<typeof Exercicio>;

/** Os desenhos que uma aula sabe mostrar, um por passo da explicação. */
export const FiguraDaAula = z.enum([
  'piano-inteiro', 'por-dentro', 'sentar', 'mao-curva', 'dedos', 'maos-no-teclado', 'grupos', 'nomes', 'polegar-direita', 'polegar-esquerda', 'tom-e-semitom',
]);
export type FiguraDaAula = z.infer<typeof FiguraDaAula>;

/** Um passo da explicação: uma ideia só, com o desenho dela. */
export const PassoDaExplicacao = z.object({ figura: FiguraDaAula, titulo: z.string(), texto: z.string() });
export type PassoDaExplicacao = z.infer<typeof PassoDaExplicacao>;

export const Aula = z.object({
  id: z.string(),
  titulo: z.string(),
  minutos: z.number().int(),
  /** Teoria curta, em parágrafos. */
  teoria: z.array(z.string()),
  /** A explicação desenhada, passo a passo, antes da teoria e dos exercícios. */
  guia: z.array(PassoDaExplicacao).optional(),
  /** Dica do Tico no fim da teoria. */
  dica: z.string(),
  exercicios: z.array(Exercicio),
});
export type Aula = z.infer<typeof Aula>;

/** A aula como a tela abre: com o treino rápido que firma o que ela ensina. Nulo quando nenhum ajuda. */
export const AulaAberta = Aula.extend({
  treino: z.object({ tipo: PraticaLivre, /** Por que este treino depois desta aula. */ motivo: z.string() }).nullable(),
});
export type AulaAberta = z.infer<typeof AulaAberta>;

export const ResumoAula = Aula.pick({ id: true, titulo: true, minutos: true });
export const Modulo = z.object({ id: z.string(), titulo: z.string(), nivel: z.number().int(), aulas: z.array(ResumoAula) });
export type Modulo = z.infer<typeof Modulo>;

export const Trilha = z.object({
  id: z.string(),
  instrumento: InstrumentoEnsino,
  titulo: z.string(),
  descricao: z.string(),
  /** Aparelho que o exercício usa: teclado MIDI, microfone ou bateria (eletrônica por MIDI, ou a da tela). */
  entrada: z.enum(['midi', 'microfone', 'bateria']),
  modulos: z.array(Modulo),
});
export type Trilha = z.infer<typeof Trilha>;
export const ListaTrilhas = z.object({ itens: z.array(Trilha) });

export const ProgressoAula = z.object({
  aulaId: z.string(),
  melhorNota: z.number().int().min(0).max(100),
  tentativas: z.number().int(),
  concluida: z.boolean(),
});
export type ProgressoAula = z.infer<typeof ProgressoAula>;

export const Progresso = z.object({
  aulas: z.array(ProgressoAula),
  niveis: z.array(z.object({ instrumento: InstrumentoEnsino, nivel: z.number().int() })),
});
export type Progresso = z.infer<typeof Progresso>;

/** Por que a pessoa diz que tocou certo. */
export const MotivoContestacao = z.enum(['nao_ouviu', 'ouviu_errado', 'fora_do_tempo', 'outro']);
export type MotivoContestacao = z.infer<typeof MotivoContestacao>;

/** Como o app chegou à nota de um exercício, e se a pessoa contestou. Serve para acertar o ouvido do app. */
export const AvaliacaoExercicio = z.object({
  tipo: z.enum(['notas', 'acorde', 'progressao', 'ritmo', 'cantar', 'afinar', 'cordas', 'cifras', 'batida', 'levada', 'musica', 'musica-canto', 'acompanhar']),
  /** A nota que o app deu, antes da contestação. */
  nota: z.number().int().min(0).max(100),
  entrada: z.enum(['midi', 'microfone', 'tela']),
  confianca: z.enum(['alta', 'media', 'baixa']),
  contestada: MotivoContestacao.nullable(),
});
export type AvaliacaoExercicio = z.infer<typeof AvaliacaoExercicio>;
const Avaliacoes = z.array(AvaliacaoExercicio).max(30).optional();

/** Quantas notas do app são contestadas, somando todo mundo nos últimos 90 dias. Só para quem revisa, e sem dizer de quem são. */
export const QualidadeNotas = z.object({
  total: z.number().int(),
  contestadas: z.number().int(),
  itens: z.array(AvaliacaoExercicio.pick({ tipo: true, entrada: true, confianca: true }).extend({
    total: z.number().int(), contestadas: z.number().int(), motivos: z.partialRecord(MotivoContestacao, z.number().int()),
  })),
});
export type QualidadeNotas = z.infer<typeof QualidadeNotas>;

/** Nota de 0 a 100 dada pelo app ao fim da aula. Conclui com 70 ou mais. */
export const EnviarResultado = z.object({
  nota: z.number().int().min(0).max(100),
  aparelho: z.string().trim().max(80).optional(),
  avaliacoes: Avaliacoes,
  /** Quantos exercícios a pessoa refez, quando não foi a aula toda. A nota continua sendo a da aula; os minutos são só os deles. */
  refeitos: z.number().int().min(1).max(30).optional(),
  /** Veio da revisão rápida: um exercício de uma aula já concluída. Marca a próxima revisão e conta os minutos, sem mexer na melhor nota. */
  soRevisao: z.boolean().optional(),
  ...camposDoEnvio,
});
export type EnviarResultado = z.infer<typeof EnviarResultado>;
export const NOTA_PARA_CONCLUIR = 70;

export const RevisaoRapida = montarRevisaoRapida(Exercicio);
export type RevisaoRapida = z.infer<typeof RevisaoRapida>;
/** Daqui para cima, a música está na mão: o app para de insistir nela. */
export const NOTA_FIRME = 90;

/** Meta de prática por dia, em minutos. */
export const MetaPratica = z.object({ minutos: z.number().int().min(10).max(30) });
export type MetaPratica = z.infer<typeof MetaPratica>;

/** Hora do lembrete de treino no celular, no horário de Brasília; nula é desligado. */
export const LembretePratica = z.object({ hora: z.number().int().min(6).max(22).nullable() });
export type LembretePratica = z.infer<typeof LembretePratica>;

const camposItemDoDia = {
  titulo: z.string(),
  instrumento: InstrumentoEnsino,
  minutos: z.number().int(),
  /** Por que está no plano de hoje, em uma frase. */
  motivo: z.string(),
  feito: z.boolean(),
  /** Melhor nota de hoje; nula enquanto não foi feito. */
  nota: z.number().int().nullable(),
};
export const ItemDoDia = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('aula'), aulaId: z.string(), ...camposItemDoDia }),
  z.object({ tipo: z.literal('revisao'), aulaId: z.string(), ...camposItemDoDia }),
  z.object({ tipo: z.literal('reforco'), aulaId: z.string(), ...camposItemDoDia }),
  z.object({ tipo: z.literal('musica'), igrejaId: z.uuid(), cultoId: z.uuid(), musicaId: z.uuid(), ...camposItemDoDia }),
]);
export type ItemDoDia = z.infer<typeof ItemDoDia>;

/** O convite para passar o repertório inteiro, no dia do culto e na véspera, a quem está na escala. */
export const PassarRepertorio = z.object({
  igrejaId: z.uuid(), cultoId: z.uuid(), instrumento: InstrumentoEnsino,
  /** 0 é hoje, 1 é amanhã. */
  dias: z.number().int(),
  /** Quantas músicas do culto dá para tocar inteiras no app. */
  musicas: z.number().int(),
  passadasHoje: z.number().int(),
});
export type PassarRepertorio = z.infer<typeof PassarRepertorio>;

/** O treino de hoje: revisões, aula nova e música do culto até encher a meta. Só a própria pessoa vê. */
export const TreinoDoDia = z.object({
  /** Dia em São Paulo, AAAA-MM-DD. */
  dia: z.string(),
  metaMinutos: z.number().int(),
  minutosFeitos: z.number().int(),
  sequencia: z.object({ atual: z.number().int(), melhor: z.number().int() }),
  /** Os últimos sete dias, do mais antigo até hoje. */
  semana: z.array(z.object({ dia: z.string(), minutos: z.number().int() })),
  /** Verdadeiro para quem ainda não tem instrumento: o app leva ao nivelamento. */
  precisaNivelar: z.boolean(),
  /** Hora do lembrete no celular (Brasília); nula é desligado. */
  lembreteHora: z.number().int().nullable(),
  /** Só no dia do culto e na véspera, com pelo menos duas músicas para tocar inteiras. */
  passar: PassarRepertorio.nullable(),
  /** No dia da volta de uma pausa de duas semanas ou mais: há quantos dias foi a última prática. */
  paradoHa: z.number().int().nullable(),
  itens: z.array(ItemDoDia),
});
export type TreinoDoDia = z.infer<typeof TreinoDoDia>;

export const Conquista = z.object({
  id: z.string(), titulo: z.string(), descricao: z.string(),
  atual: z.number().int(), alvo: z.number().int(), ganha: z.boolean(),
});
export type Conquista = z.infer<typeof Conquista>;
export const ListaConquistas = z.object({ itens: z.array(Conquista) });

/** Um degrau da prova tocada: passar no nível 1 ou no 2 mostra que a pessoa já pode ir para o seguinte. */
export const ResultadoProva = z.object({
  nivel: z.union([z.literal(1), z.literal(2)]),
  /** A nota que vale, já com a contestação. */
  nota: z.number().int().min(0).max(100),
  avaliacao: AvaliacaoExercicio.optional(),
});
export type ResultadoProva = z.infer<typeof ResultadoProva>;

export const ProvaNivelamento = z.object({
  instrumento: InstrumentoEnsino,
  provas: z.array(z.object({ nivel: ResultadoProva.shape.nivel, aulaId: z.string(), exercicio: Exercicio })),
});
export type ProvaNivelamento = z.infer<typeof ProvaNivelamento>;

const passouNaProva = (feitas: ResultadoProva[], nivel: 1 | 2) => {
  const r = feitas.find((f) => f.nivel === nivel);
  return r ? r.nota >= NOTA_PARA_CONCLUIR : null;
};

/** O próximo degrau a tocar, ou nulo quando já dá para dizer o nível. São no máximo dois. */
export function proximaProva(sugerido: number, feitas: ResultadoProva[]): 1 | 2 | null {
  const [um, dois] = [passouNaProva(feitas, 1), passouNaProva(feitas, 2)];
  if (um === null && dois === null) return sugerido >= 3 ? 2 : 1;
  if (dois === null) return um ? 2 : null;
  return dois === false && um === null ? 1 : null;
}

/** O nível que a prova mostra. Sem prova, vale o das respostas. */
export function nivelDaProva(sugerido: number, feitas: ResultadoProva[]): number {
  const [um, dois] = [passouNaProva(feitas, 1), passouNaProva(feitas, 2)];
  if (dois) return 3;
  if (um) return 2;
  if (um === false) return 1;
  return dois === false ? Math.min(sugerido, 2) : sugerido;
}

/** Nivelamento curto: três perguntas e, se a pessoa quiser, a prova tocada. */
export const CriarNivelamento = z.object({
  instrumento: InstrumentoEnsino,
  experiencia: z.enum(['nunca', 'menos_de_1_ano', '1_a_3_anos', 'mais_de_3_anos']),
  /** Para quem lê cifra (todos menos a bateria). */
  leCifra: z.boolean().optional(),
  /** Para a bateria, no lugar da cifra. */
  tocaComMetronomo: z.boolean().optional(),
  tocaNoCulto: z.boolean(),
  /** A prova tocada, se a pessoa fez: vale mais do que as respostas. */
  prova: z.array(ResultadoProva).max(2).refine((p) => new Set(p.map((x) => x.nivel)).size === p.length, 'Cada degrau da prova entra uma vez só.').optional(),
});
export type CriarNivelamento = z.infer<typeof CriarNivelamento>;
export const Nivelamento = z.object({ instrumento: InstrumentoEnsino, nivel: z.number().int().min(1).max(3), moduloInicial: z.string() });
export type Nivelamento = z.infer<typeof Nivelamento>;

/**
 * Treino de uma música do culto para um instrumento: exercícios no tom do culto, no BPM e no compasso da versão.
 * Os acordes vêm da cifra da igreja, se houver; a letra nunca vem. `avisos` diz o que falta no cadastro ou o que a pessoa precisa saber antes de começar.
 */
export const Treino = z.object({
  musicaId: z.uuid(),
  titulo: z.string(),
  instrumento: InstrumentoEnsino,
  tom: z.string().nullable(),
  bpm: z.number().int().nullable(),
  compasso: z.string().nullable(),
  /** A batida ou levada da biblioteca em uso: a que a pessoa pediu ou a combinada na igreja. Nulo na comum do compasso. */
  batida: z.object({ id: z.string(), nome: z.string() }).nullable(),
  /** A que a liderança combinou para este instrumento, se ainda serve para a música. */
  batidaDaIgreja: z.object({ id: z.string(), nome: z.string() }).nullable(),
  avisos: z.array(z.string()),
  exercicios: z.array(Exercicio),
  /** A música do começo ao fim, pelo mapa. Nulo se falta BPM ou os compassos de alguma parte. */
  musicaInteira: Exercicio.nullable(),
  /** Aulas da trilha que ensinam o que esta música pede e a pessoa ainda não concluiu. No máximo três. */
  aulas: z.array(z.object({ aulaId: z.string(), titulo: z.string(), minutos: z.number().int(), motivo: z.string() })),
  /** Treinos rápidos do instrumento que sabem começar por esta música: abrir com `musicaId` e `cultoId`. */
  rapidos: z.array(PraticaLivre),
});
export type Treino = z.infer<typeof Treino>;

const camposTreinoFeito = {
  instrumento: InstrumentoEnsino,
  /** Verdadeiro quando a pessoa passou a música do começo ao fim; falso nos exercícios. */
  inteira: z.boolean(),
  nota: z.number().int().min(0).max(100),
  bpm: z.number().int().min(20).max(300).nullable(),
};
const NotaDaParte = z.object({ nome: z.string().trim().min(1).max(60), nota: z.number().int().min(0).max(100).nullable() });

/** Guarda um treino terminado. Só a própria pessoa vê. */
export const RegistrarTreino = z.object({ ...camposTreinoFeito, partes: z.array(NotaDaParte).max(640).default([]), avaliacoes: Avaliacoes, ...camposDoEnvio });
export type RegistrarTreino = z.input<typeof RegistrarTreino>;

export const TreinoFeito = z.object({ id: z.uuid(), ...camposTreinoFeito, partes: z.array(NotaDaParte), feitoEm: z.string() });
export type TreinoFeito = z.infer<typeof TreinoFeito>;
export const ListaTreinosFeitos = z.object({ itens: z.array(TreinoFeito) });
export type ListaTreinosFeitos = z.infer<typeof ListaTreinosFeitos>;

/** Identidade visual da igreja: a cor de destaque (#RRGGBB) que o app usa como tema dos membros. */
export const IdentidadeIgreja = z.object({ cor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable() });
export type IdentidadeIgreja = z.infer<typeof IdentidadeIgreja>;

export * from './envio.js';
export * from './mes-de-pratica.js';
export * from './ministerios.js';
export * from './sugestoes-ministerio.js';
export * from './oracao.js';
export * from './metas-ministerio.js';
export * from './passos-ministerio.js';
export * from './relatorio-mes.js';
export * from './equipamentos.js';

/** Liga ou desliga os avisos da escala por e-mail (escalado e lembrete da véspera). */
export const PreferenciasAvisos = z.object({ email: z.boolean() });
export type PreferenciasAvisos = z.infer<typeof PreferenciasAvisos>;

/** Link para assinar as minhas escalas num aplicativo de calendário (.ics); nulo = desligado. */
export const LinkAgenda = z.object({ url: z.string().nullable() });
export type LinkAgenda = z.infer<typeof LinkAgenda>;
export * from './telao.js';

/** Quem tocou quanto num período: para a liderança equilibrar o rodízio. */
export const RelatorioEscala = z.object({
  de: z.iso.datetime({ offset: true }),
  ate: z.iso.datetime({ offset: true }),
  /** Cultos, ensaios e eventos no período. */
  cultos: z.number().int(),
  pessoas: z.array(z.object({
    membroId: z.uuid(),
    nome: z.string(),
    avatar: z.string().nullable(),
    vezes: z.number().int(),
    confirmou: z.number().int(),
    recusou: z.number().int(),
    semResposta: z.number().int(),
    /** Na chamada da liderança: quantas vezes veio e quantas faltou (o resto não teve chamada). */
    veio: z.number().int(),
    faltou: z.number().int(),
    /** Funções em que tocou, da mais frequente para a menos. */
    funcoes: z.array(z.object({ funcao: z.string(), vezes: z.number().int() })),
    ultima: z.iso.datetime({ offset: true }).nullable(),
  })),
  /** Quantas vezes cada função foi escalada (convidados de fora entram aqui). */
  funcoes: z.array(z.object({ funcao: z.string(), vezes: z.number().int() })),
  convidados: z.number().int(),
});
export type RelatorioEscala = z.infer<typeof RelatorioEscala>;

/** Meu histórico de escalas numa igreja: o que cada músico vê de si mesmo. */
export const MeuHistoricoEscala = z.object({
  de: z.iso.datetime({ offset: true }),
  ate: z.iso.datetime({ offset: true }),
  /** Encontros em que estive na escala e não recusei. */
  vezes: z.number().int(),
  recusou: z.number().int(),
  veio: z.number().int(),
  faltou: z.number().int(),
  funcoes: z.array(z.object({ funcao: z.string(), vezes: z.number().int() })),
  /** Vezes por mês ("AAAA-MM"), do mais antigo ao mais recente; meses sem escala entram com zero. */
  porMes: z.array(z.object({ mes: z.string(), vezes: z.number().int() })),
  /** Músicas dos repertórios em que toquei, da mais tocada para a menos (até 10). */
  musicas: z.array(z.object({ musicaId: z.uuid(), titulo: z.string(), vezes: z.number().int() })),
  /** Encontros, do mais recente ao mais antigo (até 50). */
  encontros: z.array(z.object({
    cultoId: z.uuid(),
    data: z.iso.datetime({ offset: true }),
    tipo: TipoEvento,
    titulo: z.string().nullable(),
    local: z.string().nullable(),
    funcoes: z.array(z.string()),
    confirmacao: Confirmacao,
    presente: z.boolean().nullable(),
  })),
});
export type MeuHistoricoEscala = z.infer<typeof MeuHistoricoEscala>;

/** Recado da liderança no mural da igreja. */
export const Recado = z.object({
  id: z.uuid(),
  texto: z.string(),
  fixado: z.boolean(),
  criadoEm: z.iso.datetime({ offset: true }),
  /** Quem escreveu; null se a conta foi apagada. */
  autor: z.object({ nome: z.string(), avatar: z.string().nullable() }).nullable(),
  /** A conta já abriu este recado. */
  lido: z.boolean().optional(),
  /** Só para a liderança: quantas pessoas da igreja já leram, de quantas (sem contar quem escreveu). */
  leituras: z.object({ lidos: z.number().int(), total: z.number().int() }).optional(),
  /** Reações (mesmos emojis da conversa), na ordem de EMOJIS_REACAO. Quem lê o mural vê quem reagiu. */
  reacoes: z.array(ReacaoDoRecado).optional(),
  /** Só a liderança vê: o recado está agendado para esta hora (até lá, `criadoEm` também é essa hora). */
  agendadoPara: z.iso.datetime({ offset: true }).optional(),
  /** Recado só para um ministério (só quem é dele e a liderança veem). Sem isso, é para a igreja toda. */
  ministerio: z.object({ id: z.uuid(), nome: z.string() }).optional(),
});
export type Recado = z.infer<typeof Recado>;

/** As reações de um recado depois de reagir. */
export const ReacoesDoRecado = z.object({ recadoId: z.uuid(), reacoes: z.array(ReacaoDoRecado) });
export type ReacoesDoRecado = z.infer<typeof ReacoesDoRecado>;

/** Marca como lidos os recados que a pessoa viu no mural. */
export const MarcarRecadosLidos = z.object({ ids: z.array(z.uuid()).min(1).max(50) });
export type MarcarRecadosLidos = z.infer<typeof MarcarRecadosLidos>;

/** Quem já leu e quem ainda não leu um recado (só a liderança vê). */
export const LeiturasDoRecado = z.object({
  leram: z.array(z.object({ nome: z.string(), avatar: z.string().nullable(), lidoEm: z.iso.datetime({ offset: true }) })),
  faltam: z.array(z.object({ nome: z.string(), avatar: z.string().nullable() })),
});
export type LeiturasDoRecado = z.infer<typeof LeiturasDoRecado>;

export const ListaRecados = z.object({ itens: z.array(Recado) });
/** Procurar no mural (pedaço do texto) ou ver os recados mais antigos que uma data (o `criadoEm` do último que apareceu). */
export const FiltroRecados = z.object({
  busca: z.string().trim().min(2).max(60).optional(),
  antes: z.iso.datetime({ offset: true }).optional(),
  /** Só os recados deste ministério. */
  ministerioId: z.uuid().optional(),
});
export type FiltroRecados = z.infer<typeof FiltroRecados>;
export type ListaRecados = z.infer<typeof ListaRecados>;

export const CriarRecado = z.object({
  texto: z.string().trim().min(2).max(1000),
  fixado: z.boolean().default(false),
  /** Manda também por e-mail para quem deixou os avisos ligados. */
  avisarPorEmail: z.boolean().default(false),
  /** Publicar mais tarde (até 60 dias): a igreja só vê, e só recebe o aviso, nessa hora. */
  publicarEm: z.iso.datetime({ offset: true }).optional(),
  /** Só para um ministério: só quem é dele (e a liderança) vê e recebe o aviso. */
  ministerioId: z.uuid().optional(),
});
export type CriarRecado = z.infer<typeof CriarRecado>;

/** Mudar um recado (liderança): fixar/soltar, corrigir o texto e, enquanto ainda está agendado, mudar a hora ou publicar agora (`publicarEm: null`). */
export const AlterarRecado = z.object({
  fixado: z.boolean().optional(),
  texto: z.string().trim().min(2).max(1000).optional(),
  publicarEm: z.iso.datetime({ offset: true }).nullable().optional(),
}).refine((b) => b.fixado !== undefined || b.texto !== undefined || b.publicarEm !== undefined, { message: 'Diga o que mudar.' });
export const RecadoAlterado = z.object({ fixado: z.boolean(), texto: z.string(), agendadoPara: z.string().nullable() });
export type RecadoAlterado = z.infer<typeof RecadoAlterado>;
export type AlterarRecado = z.infer<typeof AlterarRecado>;

/** O músico não pode ir e oferece a vaga para alguém da igreja assumir. */
export const PedirTroca = z.object({ recado: z.string().trim().max(200).optional() });
export type PedirTroca = z.infer<typeof PedirTroca>;

/** Vagas oferecidas em cultos que ainda vão acontecer. */
export const ListaTrocas = z.object({
  itens: z.array(z.object({
    escalaId: z.uuid(),
    cultoId: z.uuid(),
    data: z.iso.datetime({ offset: true }),
    tipo: TipoEvento,
    titulo: z.string().nullable(),
    local: z.string().nullable(),
    funcao: z.string(),
    tom: z.string().nullable(),
    quem: z.object({ nome: z.string(), avatar: z.string().nullable() }),
    recado: z.string().nullable(),
    pedidaEm: z.iso.datetime({ offset: true }),
    /** A vaga é minha (fui eu que pedi a troca). */
    minha: z.boolean(),
    /** Eu toco o instrumento da função (ou a função não é de instrumento). */
    possoAssumir: z.boolean(),
  })),
});
export type ListaTrocas = z.infer<typeof ListaTrocas>;

/** Resultado de um aviso à escala (cobrar resposta, repertório pronto): quantos e-mails saíram e quem não recebe e-mail (para chamar no WhatsApp). */
export const CobrancaEscala = z.object({
  avisados: z.number().int(),
  semEmail: z.array(z.string()),
  /** Pessoas com conta que também receberam o aviso no celular (para quem ativou os avisos no app). */
  noCelular: z.number().int().optional(),
});
export type CobrancaEscala = z.infer<typeof CobrancaEscala>;

/** Pessoa da igreja num acompanhamento (avatar em pixel ou nulo). */
const PessoaDaIgreja = z.object({ membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable() });

export const CriarPedidoDisponibilidade = z.object({
  /** Mês pedido, "2027-01". */
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM'),
  /** Até quando marcar. */
  prazo: z.iso.datetime({ offset: true }),
  avisarPorEmail: z.boolean().default(true),
});
export type CriarPedidoDisponibilidade = z.infer<typeof CriarPedidoDisponibilidade>;

/** "Marquem até dia X os dias em que não podem em janeiro." */
export const PedidoDisponibilidade = z.object({
  id: z.uuid(),
  mes: z.string(),
  prazo: z.string(),
  criadoEm: z.string(),
  /** Eu já disse que terminei de marcar. */
  respondi: z.boolean(),
  /** Quem já respondeu e quem falta. Só para a liderança; nulo para os outros. */
  acompanhamento: z.object({ responderam: z.array(PessoaDaIgreja), faltam: z.array(PessoaDaIgreja) }).nullable(),
});
export type PedidoDisponibilidade = z.infer<typeof PedidoDisponibilidade>;

export const ListaPedidosDisponibilidade = z.object({ itens: z.array(PedidoDisponibilidade) });
export type ListaPedidosDisponibilidade = z.infer<typeof ListaPedidosDisponibilidade>;

/** Chamada de uma linha da escala: veio, faltou ou desmarcar (nulo). */
export const DefinirPresenca = z.object({ presente: z.boolean().nullable() });

/** "Cheguei": a pessoa escalada marca de 2 horas antes até 2 horas depois do começo do encontro. */
export const JANELA_CHEGUEI = { antesMin: 120, depoisMin: 120 } as const;
export function podeMarcarCheguei(dataEncontro: string | Date, agora: Date): boolean {
  const ms = new Date(dataEncontro).getTime() - agora.getTime();
  return ms <= JANELA_CHEGUEI.antesMin * 60_000 && -ms <= JANELA_CHEGUEI.depoisMin * 60_000;
}
export const MarcarCheguei = z.object({ chegou: z.boolean() });
export const Cheguei = z.object({ chegouEm: z.iso.datetime({ offset: true }).nullable() });
export type DefinirPresenca = z.infer<typeof DefinirPresenca>;

/** Equipe fixa da escala: um time salvo para escalar de uma vez. */
export const SalvarEquipe = z.object({
  nome: z.string().trim().min(2).max(60),
  ministerioId: z.uuid().nullable().optional(),
  itens: z.array(z.object({ membroId: z.uuid(), funcao: z.string().trim().min(2).max(60) })).min(1).max(40),
});
export type SalvarEquipe = z.infer<typeof SalvarEquipe>;

export const Equipe = z.object({
  id: z.uuid(),
  nome: z.string(),
  ministerioId: z.uuid().nullable(),
  itens: z.array(z.object({ membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), funcao: z.string() })),
});
export type Equipe = z.infer<typeof Equipe>;

export const ListaEquipes = z.object({ itens: z.array(Equipe) });
export type ListaEquipes = z.infer<typeof ListaEquipes>;

/** Resultado de escalar uma equipe no culto: quem entrou e quem ficou de fora, com o motivo. */
export const EquipeEscalada = z.object({
  escalados: z.number().int(),
  pulados: z.array(z.object({ nome: z.string(), funcao: z.string(), motivo: z.enum(['ja_escalado', 'indisponivel', 'no_limite', 'em_outro_encontro']) })),
  culto: Culto,
});
export type EquipeEscalada = z.infer<typeof EquipeEscalada>;

/** Ficha completa: a pessoa, o histórico do período e o que vem pela frente. */
export const FichaCompleta = FichaMembro.extend({ membro: Membro, historico: MeuHistoricoEscala });
export type FichaCompleta = z.infer<typeof FichaCompleta>;
export * from './vagas-abertas.js';
export * from './conversa.js';
export * from './retornos.js';
export * from './cuidado.js';
export * from './plano-ensaio.js';
export * from './retrospectiva.js';
export * from './datas-especiais.js';

/** Repetir um encontro em outra data, levando o que a liderança escolher. */
export const DuplicarCulto = z.object({
  data: z.iso.datetime({ offset: true }),
  escala: z.boolean().default(true),
  repertorio: z.boolean().default(true),
  roteiro: z.boolean().default(true),
  tarefas: z.boolean().default(true),
  rascunho: z.boolean().optional(),
  /** Outro tipo para o encontro novo (ex.: "ensaio" para ensaiar o culto). Sem ele, o mesmo tipo. */
  tipo: TipoEvento.optional(),
  /** Outro nome. Sem ele: o mesmo nome; virando ensaio, "Ensaio para o culto de 28/12". */
  titulo: z.string().trim().max(80).nullable().optional(),
});
export type DuplicarCulto = z.infer<typeof DuplicarCulto>;
export const CultoDuplicado = EquipeEscalada.extend({
  copiado: z.object({ musicas: z.number().int(), momentos: z.number().int(), tarefas: z.number().int() }),
});
export type CultoDuplicado = z.infer<typeof CultoDuplicado>;

// ——— Ficha do encontro (para a mesa de som, o mural ou o WhatsApp) ———
export const FichaEncontro = z.object({
  encontro: z.object({
    id: z.uuid(), data: z.iso.datetime(), tipo: TipoEvento, titulo: z.string().nullable(), local: z.string().nullable(),
    ministerio: z.string().nullable(), chegadaMin: z.number().int().nullable(), observacao: z.string().nullable(),
  }),
  /** Uma linha por função, só com quem não recusou. */
  equipe: z.array(z.object({ funcao: z.string(), pessoas: z.array(z.string()) })),
  musicas: z.array(z.object({
    numero: z.number().int(), titulo: z.string(), tom: z.string().nullable(), interprete: z.string().nullable(),
    bpm: z.number().int().nullable(), compasso: z.string().nullable(), mapa: z.array(z.string()), observacoes: z.string().nullable(),
  })),
  roteiro: z.array(z.object({ horario: z.iso.datetime(), titulo: z.string(), tipo: z.enum(['momento', 'musica']), detalhe: z.string().nullable() })),
  totalMin: z.number().int(),
  tarefas: z.array(z.object({ texto: z.string(), responsavel: z.string().nullable(), feita: z.boolean() })),
});
export type FichaEncontro = z.infer<typeof FichaEncontro>;
// ——— Pedir para entrar no ministério ———

export const EstadoPedido = z.enum(['pendente', 'aceito', 'recusado']);

/** "Quero entrar neste ministério". */
export const PedidoMinisterio = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  ministerio: z.string(),
  pessoa: z.object({ membroId: z.uuid(), usuarioId: z.uuid().nullable(), nome: z.string(), avatar: z.string().nullable() }),
  instrumentos: z.array(Instrumento),
  recado: z.string().nullable(),
  estado: EstadoPedido,
  criadoEm: z.string(),
  meu: z.boolean(),
  /** A pessoa já está no ministério e pede para tocar também estes instrumentos. */
  jaParticipa: z.boolean(),
});
export type PedidoMinisterio = z.infer<typeof PedidoMinisterio>;
export const ListaPedidosMinisterio = z.object({ itens: z.array(PedidoMinisterio) });
export type ListaPedidosMinisterio = z.infer<typeof ListaPedidosMinisterio>;

export const PedirMinisterio = z.object({
  instrumentos: z.array(Instrumento).max(7).default([]),
  recado: z.string().trim().max(500).nullish(),
});
export type PedirMinisterio = z.infer<typeof PedirMinisterio>;

export const DecidirPedido = z.object({
  aceitar: z.boolean(),
  /** A liderança pode ajustar os instrumentos ao aceitar. */
  instrumentos: z.array(Instrumento).max(7).optional(),
});
export type DecidirPedido = z.infer<typeof DecidirPedido>;
export * from './indicadores.js';
export * from './cobertura.js';
export * from './marcos.js';
export * from './notificacoes.js';
export * from './lixeira.js';
export * from './caderno.js';
export * from './pontos-da-pratica.js';
export * from './palavras.js';
export * from './rede.js';
export * from './compras-ministerio.js';
export * from './obrigados.js';
