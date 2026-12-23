import { boolean, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id, instrumento } from './comum.js';
import { igrejas } from './igreja.js';
import { cultos, escalas } from './ministerio.js';
import { usuarios } from './identidade.js';

/**
 * Rede de músicos (migração 0101, ADR 0010). Liga pessoas de igrejas diferentes, então o RLS aqui é por pessoa, não por igreja.
 * O perfil só é lido por quem é dono dele; os outros veem o cartão que mgb_rede_buscar devolve, sem contato nem lugar.
 */
export const redePerfis = pgTable('rede_perfis', {
  usuarioId: uuid().primaryKey().references(() => usuarios.id, { onDelete: 'cascade' }),
  visivel: boolean().notNull().default(false),
  sobre: text().notNull().default(''),
  instrumentos: instrumento().array().notNull(),
  /** Código do IBGE. Nome e UF vêm de conteudo/cidades.ts. */
  cidadeId: integer().notNull(),
  /** Centro da cidade ou, se a pessoa mandou, o quadrado de uns 2 km onde ela está. */
  lat: real().notNull(),
  lon: real().notNull(),
  lugarAproximado: boolean().notNull().default(false),
  raioKm: integer().notNull(),
  /** voluntario | cache | os_dois */
  aceita: text().notNull(),
  cacheMinimoCentavos: integer(),
  veiculo: boolean().notNull().default(false),
  instrumentoProprio: boolean().notNull().default(false),
  video: text(),
  whatsapp: text(),
  ...carimbos,
}, (t) => [index('rede_perfis_lugar_idx').on(t.lat, t.lon)]);

/** Vaga aberta: "preciso de um baterista domingo". Quem se oferece ganha um convite ligado a ela. Os outros não veem o endereço. */
export const redeVagas = pgTable('rede_vagas', {
  id: id(),
  autorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'set null' }),
  igrejaNome: text(),
  cultoId: uuid().references(() => cultos.id, { onDelete: 'set null' }),
  instrumento: instrumento().notNull(),
  quando: timestamp({ withTimezone: true }).notNull(),
  /** Código do IBGE e o centro da cidade, para a distância. */
  cidadeId: integer().notNull(),
  lat: real().notNull(),
  lon: real().notNull(),
  local: text().notNull(),
  detalhes: text().notNull().default(''),
  /** Nulo = voluntário. */
  valorCentavos: integer(),
  pedeVeiculo: boolean().notNull().default(false),
  pedeInstrumento: boolean().notNull().default(false),
  /** aberta | fechada */
  situacao: text().notNull().default('aberta'),
  ...carimbos,
}, (t) => [
  index('rede_vagas_autor_id_idx').on(t.autorId), index('rede_vagas_igreja_id_idx').on(t.igrejaId), index('rede_vagas_culto_id_idx').on(t.cultoId),
  index('rede_vagas_quando_idx').on(t.quando),
]);

/** Convite para tocar. As duas pessoas leem; o valor vai e volta até alguém aceitar. O dinheiro não passa pelo app. */
export const redeConvites = pgTable('rede_convites', {
  id: id(),
  deId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  paraId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'set null' }),
  /** O nome fica guardado porque quem recebe não enxerga a igreja. */
  igrejaNome: text(),
  cultoId: uuid().references(() => cultos.id, { onDelete: 'set null' }),
  /** A pessoa se ofereceu para esta vaga. */
  vagaId: uuid().references(() => redeVagas.id, { onDelete: 'set null' }),
  /** Linha de convidado criada na escala quando a pessoa aceitou. */
  escalaId: uuid().references(() => escalas.id, { onDelete: 'set null' }),
  instrumento: instrumento().notNull(),
  quando: timestamp({ withTimezone: true }).notNull(),
  local: text().notNull(),
  detalhes: text().notNull().default(''),
  valorCentavos: integer(),
  pedeVeiculo: boolean().notNull().default(false),
  pedeInstrumento: boolean().notNull().default(false),
  /** aberto | aceito | recusado | cancelado */
  situacao: text().notNull().default('aberto'),
  /** De quem é a vez de responder enquanto está aberto. */
  vezDe: uuid(),
  motivo: text(),
  respondidoEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [
  index('rede_convites_de_id_idx').on(t.deId), index('rede_convites_para_id_idx').on(t.paraId),
  index('rede_convites_igreja_id_idx').on(t.igrejaId), index('rede_convites_culto_id_idx').on(t.cultoId), index('rede_convites_escala_id_idx').on(t.escalaId),
  index('rede_convites_vaga_id_idx').on(t.vagaId),
]);

/** Conversa do convite, só entre as duas pessoas. */
export const redeMensagens = pgTable('rede_mensagens', {
  id: id(),
  conviteId: uuid().notNull().references(() => redeConvites.id, { onDelete: 'cascade' }),
  autorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  texto: text().notNull(),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('rede_mensagens_convite_id_idx').on(t.conviteId), index('rede_mensagens_autor_id_idx').on(t.autorId)]);

/** Como foi tocar juntos: uma por pessoa em cada convite aceito. Fechada: só aparece quando os dois avaliaram ou depois de 14 dias, e quem confere são as funções. */
export const redeAvaliacoes = pgTable('rede_avaliacoes', {
  id: id(),
  conviteId: uuid().notNull().references(() => redeConvites.id, { onDelete: 'cascade' }),
  autorId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  sobreId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nota: integer().notNull(),
  texto: text().notNull().default(''),
  resposta: text(),
  ...carimbos,
}, (t) => [
  unique('rede_avaliacoes_uma_por_pessoa').on(t.conviteId, t.autorId),
  index('rede_avaliacoes_autor_id_idx').on(t.autorId), index('rede_avaliacoes_sobre_id_idx').on(t.sobreId),
]);

/** Quem eu não quero ver nem que me veja. A outra pessoa não fica sabendo. */
export const redeBloqueios = pgTable('rede_bloqueios', {
  usuarioId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  bloqueadoId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.usuarioId, t.bloqueadoId] }), index('rede_bloqueios_bloqueado_id_idx').on(t.bloqueadoId)]);

/** Denúncias da rede, lidas só pelos revisores (quem mantém o app). Fechada: a API passa pelas funções. */
export const redeDenuncias = pgTable('rede_denuncias', {
  id: id(),
  denuncianteId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  sobreId: uuid().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  motivo: text().notNull(),
  texto: text().notNull().default(''),
  /** O "sobre mim" e as últimas mensagens na hora da denúncia: a pessoa pode mudar o perfil depois. */
  perfil: text().notNull().default(''),
  conversa: jsonb().$type<{ doDenunciado: boolean; texto: string }[]>().notNull().default([]),
  resolvidaEm: timestamp({ withTimezone: true }),
  ...carimbos,
}, (t) => [index('rede_denuncias_denunciante_id_idx').on(t.denuncianteId), index('rede_denuncias_sobre_id_idx').on(t.sobreId)]);

/** Contas fora da rede por decisão de quem mantém o app. Fechada. */
export const redeSuspensos = pgTable('rede_suspensos', {
  usuarioId: uuid().primaryKey().references(() => usuarios.id, { onDelete: 'cascade' }),
  criadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
