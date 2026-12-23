import { z } from 'zod';
import { reais } from './planos.js';

/**
 * Rede de músicos: quem quer tocar em outras igrejas aparece na busca por perto e recebe convites, com cachê ou voluntários.
 * Só para maiores de 18 anos. O cachê é combinado aqui e pago direto entre as pessoas: o app não cobra nem guarda dinheiro.
 */

/** Cópia do enum do index para não criar importação em círculo. */
const InstrumentoRede = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);

export const IDADE_DA_REDE = 18;
export const RAIOS_KM = [5, 10, 25, 50, 100, 200] as const;
export const MAX_CACHE_CENTAVOS = 20_000_00;
/** Convites sem resposta que uma pessoa pode ter ao mesmo tempo, para ninguém sair chamando todo mundo. */
export const MAX_CONVITES_ABERTOS = 15;
/** Vagas abertas ao mesmo tempo por pessoa. */
export const MAX_VAGAS_ABERTAS = 5;
/** Mensagens seguidas antes de a outra pessoa responder. */
export const MAX_MENSAGENS_SEM_RESPOSTA = 3;
/** A conversa do convite fecha tantos dias depois da data de tocar. */
export const DIAS_CONVERSA_ABERTA = 7;
/** Dá para avaliar de 2 horas a 14 dias depois do horário de tocar. Os mesmos números estão nas funções da migração 0102. */
export const HORAS_ATE_AVALIAR = 2;
export const DIAS_PARA_AVALIAR = 14;

/** `falta_idade`: precisa dizer quando nasceu. `suspenso`: quem mantém o app tirou da rede depois de uma denúncia. */
export const AcessoRede = z.enum(['liberado', 'falta_idade', 'menor', 'suspenso']);
export type AcessoRede = z.infer<typeof AcessoRede>;

export const AceitaTocar = z.enum(['voluntario', 'cache', 'os_dois']);
export type AceitaTocar = z.infer<typeof AceitaTocar>;

/** O servidor arredonda para um quadrado de uns 2 km antes de usar, e nunca devolve. */
export const Posicao = z.object({ lat: z.number().min(-35).max(7), lon: z.number().min(-75).max(-28) });
export type Posicao = z.infer<typeof Posicao>;

export const Cidade = z.object({ id: z.number().int(), nome: z.string(), uf: z.string().length(2) });
export type Cidade = z.infer<typeof Cidade>;
export const ListaCidades = z.object({ itens: z.array(Cidade) });
export type ListaCidades = z.infer<typeof ListaCidades>;
export const nomeDaCidade = (c: Pick<Cidade, 'nome' | 'uf'>) => `${c.nome}, ${c.uf}`;

const Centavos = z.number().int().min(100).max(MAX_CACHE_CENTAVOS);
const Telefone = z.string().transform((t) => t.replace(/\D/g, '')).pipe(z.string().regex(/^\d{10,13}$/, 'Confira o WhatsApp, com DDD.'));
const LinkDeVideo = z.url({ protocol: /^https$/ }).max(300)
  .refine((u) => /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|instagram\.com|vimeo\.com)$/.test(new URL(u).hostname), 'Use um link do YouTube, Instagram ou Vimeo.');

export const PerfilRede = z.object({
  visivel: z.boolean(),
  sobre: z.string(),
  instrumentos: z.array(InstrumentoRede),
  cidade: Cidade,
  /** De onde a distância é contada: o centro da cidade ou o lugar aproximado que a pessoa mandou. */
  lugar: z.enum(['cidade', 'aproximado']),
  raioKm: z.number().int(),
  aceita: AceitaTocar,
  cacheMinimoCentavos: z.number().int().nullable(),
  veiculo: z.boolean(),
  instrumentoProprio: z.boolean(),
  video: z.string().nullable(),
  /** Só aparece para quem teve o convite aceito. */
  whatsapp: z.string().nullable(),
});
export type PerfilRede = z.infer<typeof PerfilRede>;

export const MinhaRede = z.object({ acesso: AcessoRede, perfil: PerfilRede.nullable() });
export type MinhaRede = z.infer<typeof MinhaRede>;

export const SalvarPerfilRede = z.object({
  visivel: z.boolean(),
  sobre: z.string().trim().max(400).default(''),
  instrumentos: z.array(InstrumentoRede).min(1).max(7).refine((l) => new Set(l).size === l.length, { message: 'Instrumento repetido.' }),
  cidadeId: z.number().int(),
  /** Sem este campo, fica como está; nulo volta para o centro da cidade. Trocar de cidade sem mandar também volta. */
  posicao: Posicao.nullable().optional(),
  raioKm: z.number().int().min(1).max(200),
  aceita: AceitaTocar,
  cacheMinimoCentavos: Centavos.nullable().default(null),
  veiculo: z.boolean(),
  instrumentoProprio: z.boolean(),
  video: LinkDeVideo.nullable().default(null),
  whatsapp: Telefone.nullable().default(null),
});
export type SalvarPerfilRede = z.infer<typeof SalvarPerfilRede>;

export const BuscarMusicos = z.object({
  onde: z.union([z.object({ cidadeId: z.number().int() }), z.object({ posicao: Posicao })]),
  raioKm: z.number().int().min(1).max(200).default(25),
  instrumento: InstrumentoRede.optional(),
  /** `voluntario` e `cache` incluem quem topa os dois. */
  aceita: z.enum(['voluntario', 'cache']).optional(),
  /** Só quem não pediu mínimo, ou pediu até este valor. */
  cacheMaximoCentavos: Centavos.optional(),
  veiculo: z.boolean().optional(),
  instrumentoProprio: z.boolean().optional(),
  /** Tira quem já aceitou outro convite da rede perto dessa hora. */
  quando: z.iso.datetime({ offset: true }).optional(),
  pular: z.number().int().min(0).max(500).default(0),
});
export type BuscarMusicos = z.input<typeof BuscarMusicos>;

/** Média de 1 a 5, só a partir de 3 pessoas diferentes. */
export const ReputacaoRede = z.object({ media: z.number(), pessoas: z.number().int() });
export type ReputacaoRede = z.infer<typeof ReputacaoRede>;

export const AvaliacaoRede = z.object({ nota: z.number().int(), texto: z.string(), resposta: z.string().nullable() });
export type AvaliacaoRede = z.infer<typeof AvaliacaoRede>;
export const AvaliarNaRede = z.object({ nota: z.number().int().min(1).max(5), texto: z.string().trim().max(400).default('') });
export type AvaliarNaRede = z.input<typeof AvaliarNaRede>;
export const ResponderAvaliacaoRede = z.object({ texto: z.string().trim().min(1).max(400) });

/** Como foi, num convite aceito que já aconteceu. */
export const AvaliacoesDoConvite = z.object({
  pode: z.boolean(),
  /** Último dia para avaliar. Depois dele, quem avaliou aparece mesmo que o outro não tenha avaliado. */
  ate: z.string(),
  minha: AvaliacaoRede.nullable(),
  /** O que a outra pessoa disse de mim. Só quando os dois avaliaram ou o prazo acabou. */
  dela: AvaliacaoRede.nullable(),
});
export type AvaliacoesDoConvite = z.infer<typeof AvaliacoesDoConvite>;

export const AvaliacoesDaPessoa = z.object({
  comoMusico: ReputacaoRede.nullable(),
  itens: z.array(AvaliacaoRede.extend({
    comoMusico: z.boolean(),
    /** A igreja onde a pessoa tocou; nulo se o convite não foi por uma igreja. */
    igreja: z.string().nullable(),
    quando: z.string(),
  })),
});
export type AvaliacoesDaPessoa = z.infer<typeof AvaliacoesDaPessoa>;

/** O que qualquer pessoa da rede vê: sem sobrenome inteiro, contato, igreja, nível nem lugar. */
export const MusicoPerto = z.object({
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  sobre: z.string(),
  instrumentos: z.array(InstrumentoRede),
  cidade: Cidade,
  /** "Até N km": a distância vem em faixas, para ninguém descobrir o endereço. */
  ateKm: z.number().int(),
  aceita: AceitaTocar,
  cacheMinimoCentavos: z.number().int().nullable(),
  veiculo: z.boolean(),
  instrumentoProprio: z.boolean(),
  video: z.string().nullable(),
  /** Como músico. */
  reputacao: ReputacaoRede.nullable(),
  /** Convite em aberto ou aceito que eu já mandei para esta pessoa, para tocar daqui para a frente. */
  conviteId: z.uuid().nullable(),
});
export type MusicoPerto = z.infer<typeof MusicoPerto>;
export const ListaMusicosPerto = z.object({ itens: z.array(MusicoPerto), temMais: z.boolean() });
export type ListaMusicosPerto = z.infer<typeof ListaMusicosPerto>;

/** `vencido`: ninguém fechou e a data passou. */
export const SituacaoConvite = z.enum(['aberto', 'aceito', 'recusado', 'cancelado', 'vencido']);
export type SituacaoConvite = z.infer<typeof SituacaoConvite>;

export const TaxaContratacao = z.object({
  centavos: z.number().int(),
  /** Hoje sempre falso: a cobrança da taxa não está ligada. */
  cobrada: z.boolean(),
});

export const ConviteRede = z.object({
  id: z.uuid(),
  sentido: z.enum(['enviado', 'recebido']),
  outro: z.object({
    usuarioId: z.uuid(), nome: z.string(), avatar: z.string().nullable(),
    /** Só depois do aceite, e se a pessoa cadastrou. */
    whatsapp: z.string().nullable(),
    /** De quem convida, a média é da igreja quando o convite é por ela. */
    reputacao: ReputacaoRede.nullable(),
  }),
  igreja: z.string().nullable(),
  /** A pessoa se ofereceu para esta vaga; quem recebeu o convite é quem se ofereceu. */
  vagaId: z.uuid().nullable(),
  /** Encontro da igreja que originou o convite. Só para quem convidou. */
  culto: z.object({ id: z.uuid(), igrejaId: z.uuid() }).nullable(),
  instrumento: InstrumentoRede,
  quando: z.string(),
  local: z.string(),
  detalhes: z.string(),
  /** Nulo = voluntário. */
  valorCentavos: z.number().int().nullable(),
  pedeVeiculo: z.boolean(),
  pedeInstrumento: z.boolean(),
  situacao: SituacaoConvite,
  /** Falta a minha resposta (ao convite ou ao valor que a outra pessoa propôs). */
  minhaVez: z.boolean(),
  motivo: z.string().nullable(),
  podeConversar: z.boolean(),
  /** Página com as músicas do encontro, para quem aceitou. */
  repertorioUrl: z.string().nullable(),
  /** Taxa do app para quem contrata com cachê. O músico recebe o valor inteiro. */
  taxa: TaxaContratacao.nullable(),
  /** Nulo enquanto não aconteceu. */
  avaliacao: AvaliacoesDoConvite.nullable(),
  criadoEm: z.string(),
});
export type ConviteRede = z.infer<typeof ConviteRede>;
export const ListaConvitesRede = z.object({ itens: z.array(ConviteRede) });
export type ListaConvitesRede = z.infer<typeof ListaConvitesRede>;

export const CriarConviteRede = z.object({
  paraId: z.uuid(),
  /** Encontro da igreja (só a liderança dela). Data e local vêm dele, e quem aceita entra na escala como convidado. */
  culto: z.object({ igrejaId: z.uuid(), cultoId: z.uuid() }).optional(),
  instrumento: InstrumentoRede,
  /** Obrigatório sem `culto`. */
  quando: z.iso.datetime({ offset: true }).optional(),
  local: z.string().trim().max(160).default(''),
  detalhes: z.string().trim().max(500).default(''),
  valorCentavos: Centavos.nullable(),
  pedeVeiculo: z.boolean().default(false),
  pedeInstrumento: z.boolean().default(false),
}).refine((c) => c.culto || (c.quando && c.local.length >= 3), { message: 'Diga quando e onde.', path: ['quando'] });
export type CriarConviteRede = z.input<typeof CriarConviteRede>;

const Motivo = z.string().trim().max(200).optional();
export const ResponderConviteRede = z.discriminatedUnion('acao', [
  /** Leva o valor que a pessoa viu: se ele mudou nesse meio-tempo, não aceita. */
  z.object({ acao: z.literal('aceitar'), valorCentavos: Centavos.nullable() }),
  z.object({ acao: z.literal('recusar'), motivo: Motivo }),
  z.object({ acao: z.literal('propor'), valorCentavos: Centavos }),
  z.object({ acao: z.literal('cancelar'), motivo: Motivo }),
]);
export type ResponderConviteRede = z.infer<typeof ResponderConviteRede>;

export const MensagemRede = z.object({ id: z.uuid(), minha: z.boolean(), texto: z.string(), criadoEm: z.string() });
export type MensagemRede = z.infer<typeof MensagemRede>;
export const MandarMensagemRede = z.object({ texto: z.string().trim().min(1).max(1000) });
export type MandarMensagemRede = z.infer<typeof MandarMensagemRede>;
/** Quem se ofereceu ou foi convidado, para quem chama decidir. */
export const PerfilDoConvite = MusicoPerto.pick({ sobre: true, instrumentos: true, cidade: true, veiculo: true, instrumentoProprio: true, video: true });
export type PerfilDoConvite = z.infer<typeof PerfilDoConvite>;
export const ConviteAberto = z.object({ convite: ConviteRede, mensagens: z.array(MensagemRede), perfil: PerfilDoConvite.nullable() });
export type ConviteAberto = z.infer<typeof ConviteAberto>;

/** Vaga aberta. O endereço só aparece para quem abriu; quem se oferece vê no convite. */
export const VagaRede = z.object({
  id: z.uuid(),
  minha: z.boolean(),
  autor: z.object({ usuarioId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), reputacao: ReputacaoRede.nullable() }),
  igreja: z.string().nullable(),
  instrumento: InstrumentoRede,
  quando: z.string(),
  cidade: Cidade,
  /** Só na busca. */
  ateKm: z.number().int().nullable(),
  local: z.string().nullable(),
  detalhes: z.string(),
  valorCentavos: z.number().int().nullable(),
  pedeVeiculo: z.boolean(),
  pedeInstrumento: z.boolean(),
  situacao: z.enum(['aberta', 'fechada', 'vencida']),
  /** Quantas pessoas se ofereceram e não desistiram. Só para quem abriu. */
  ofertas: z.number().int(),
  /** O convite que nasceu quando eu me ofereci. */
  conviteId: z.uuid().nullable(),
});
export type VagaRede = z.infer<typeof VagaRede>;
export const ListaVagasRede = z.object({ itens: z.array(VagaRede), temMais: z.boolean() });
export type ListaVagasRede = z.infer<typeof ListaVagasRede>;
export const VagaRedeAberta = z.object({ vaga: VagaRede, ofertas: z.array(ConviteRede) });
export type VagaRedeAberta = z.infer<typeof VagaRedeAberta>;

export const BuscarVagas = z.object({
  onde: z.union([z.object({ cidadeId: z.number().int() }), z.object({ posicao: Posicao })]),
  raioKm: z.number().int().min(1).max(200).default(50),
  instrumento: InstrumentoRede.optional(),
  aceita: z.enum(['voluntario', 'cache']).optional(),
  pular: z.number().int().min(0).max(500).default(0),
});
export type BuscarVagas = z.input<typeof BuscarVagas>;

export const AbrirVaga = z.object({
  culto: z.object({ igrejaId: z.uuid(), cultoId: z.uuid() }).optional(),
  instrumento: InstrumentoRede,
  cidadeId: z.number().int(),
  quando: z.iso.datetime({ offset: true }).optional(),
  local: z.string().trim().max(160).default(''),
  detalhes: z.string().trim().max(500).default(''),
  valorCentavos: Centavos.nullable(),
  pedeVeiculo: z.boolean().default(false),
  pedeInstrumento: z.boolean().default(false),
}).refine((c) => c.culto || (c.quando && c.local.length >= 3), { message: 'Diga quando e onde.', path: ['quando'] });
export type AbrirVaga = z.input<typeof AbrirVaga>;
/** `avisados`: quantas pessoas por perto a vaga alcança na hora. */
export const VagaCriada = z.object({ vaga: VagaRede, avisados: z.number().int() });
export type VagaCriada = z.infer<typeof VagaCriada>;
export const OferecerNaVaga = z.object({ valorCentavos: Centavos.nullable(), texto: z.string().trim().max(1000).default('') });
export type OferecerNaVaga = z.input<typeof OferecerNaVaga>;
export const MudarVaga = z.object({ aberta: z.boolean() });

export const MudarBloqueio = z.object({ usuarioId: z.uuid(), bloqueado: z.boolean() });
export type MudarBloqueio = z.infer<typeof MudarBloqueio>;
export const ListaBloqueados = z.object({ itens: z.array(z.object({ usuarioId: z.uuid(), nome: z.string() })) });
export type ListaBloqueados = z.infer<typeof ListaBloqueados>;

export const MotivoDenuncia = z.enum(['ofensa', 'assedio', 'golpe', 'falso', 'menor', 'outro']);
export type MotivoDenuncia = z.infer<typeof MotivoDenuncia>;
export const NOMES_MOTIVO_DENUNCIA: Record<MotivoDenuncia, string> = {
  ofensa: 'Ofensa', assedio: 'Assédio ou conteúdo sexual', golpe: 'Golpe ou calote', falso: 'Perfil falso', menor: 'Parece ser menor de 18', outro: 'Outro motivo',
};
export const DenunciarNaRede = z.object({
  usuarioId: z.uuid(),
  /** Com o convite, as últimas mensagens dele vão junto para quem mantém o app. */
  conviteId: z.uuid().optional(),
  /** Denúncia de uma vaga aberta: o texto dela vai junto. */
  vagaId: z.uuid().optional(),
  motivo: MotivoDenuncia,
  texto: z.string().trim().max(500).default(''),
});
export type DenunciarNaRede = z.input<typeof DenunciarNaRede>;

/** Para quem mantém o app. Sem o nome de quem denunciou. */
export const DenunciaRede = z.object({
  id: z.uuid(), sobre: z.object({ usuarioId: z.uuid(), nome: z.string() }), motivo: MotivoDenuncia, texto: z.string(),
  perfil: z.string(), conversa: z.array(z.object({ doDenunciado: z.boolean(), texto: z.string() })),
  /** Quantas pessoas diferentes já denunciaram esta conta. */
  denunciantes: z.number().int(), suspenso: z.boolean(), criadoEm: z.string(),
});
export type DenunciaRede = z.infer<typeof DenunciaRede>;
export const ListaDenunciasRede = z.object({ itens: z.array(DenunciaRede) });
export type ListaDenunciasRede = z.infer<typeof ListaDenunciasRede>;
export const DecidirDenunciaRede = z.object({ suspender: z.boolean() });

/** "Ana Paula de Souza" vira "Ana S.": o nome inteiro só aparece depois do aceite. */
export function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const ultimo = partes.length > 1 ? partes.at(-1)! : '';
  return ultimo ? `${partes[0]} ${ultimo[0]!.toUpperCase()}.` : partes[0]!;
}

/** Faixa que contém a distância: 3 km vira 5. */
export function faixaDeDistancia(km: number): number {
  return [2, 5, 10, 15, 25, 50, 100, 150].find((f) => km <= f) ?? 200;
}

export function fraseDoValor(centavos: number | null): string {
  return centavos === null ? 'Voluntário' : `Cachê de ${reais(centavos)}`;
}

/** Taxa fixa de quem assina, decidida em 20/12/2026. */
const TAXA_DO_PLANO: Record<string, number> = { individual: 10_00, grupo: 8_00, essencial: 6_00, plus: 5_00, premium: 3_00, enterprise: 2_00 };

/** Taxa do app por contratação com cachê: 10% para quem não assina; quem assina paga o menor entre a taxa fixa do plano e os 10%. Voluntário não tem taxa. */
export function taxaDaContratacao(plano: string | null, valorCentavos: number | null): number {
  if (valorCentavos === null) return 0;
  return Math.min(Math.round(valorCentavos * 0.1), (plano && TAXA_DO_PLANO[plano]) || Infinity);
}

/** "1.234,50" ou "150" em centavos; nulo se não for um valor. */
export function lerReais(texto: string): number | null {
  const t = texto.trim().replace(/^R\$\s*/i, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t)) return null;
  const [inteiro, resto = ''] = t.replace(/\./g, '').split(',');
  return Number(inteiro) * 100 + Number(resto.padEnd(2, '0'));
}
