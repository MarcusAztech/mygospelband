import { boolean, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { usuarios } from './identidade.js';
import { igrejas } from './igreja.js';

/** O que o Stripe diz, igual para a igreja e para a pessoa. */
const doStripe = () => ({
  stripeCliente: text().notNull().unique(),
  stripeAssinatura: text(),
  plano: text(),
  centavos: integer(),
  situacao: text().$type<'processando' | 'ativa' | 'atrasada' | 'encerrada'>(),
  proximaCobranca: timestamp({ withTimezone: true }),
  cancelaNoFim: boolean().notNull().default(false),
  /** A cobrança que já foi avisada por e-mail. */
  renovacaoAvisada: timestamp({ withTimezone: true }),
});

/**
 * Cópia do que o Stripe diz da assinatura de cada igreja. O app só lê; quem grava são as funções
 * mgb_assinatura_cliente e mgb_assinatura_gravar. Sem `plano`, a pessoa abriu o pagamento e não terminou.
 */
export const assinaturas = pgTable('assinaturas', {
  id: id(),
  igrejaId: uuid().notNull().unique().references(() => igrejas.id, { onDelete: 'cascade' }),
  /** Quem da liderança contratou: recebe o aviso antes de renovar. */
  responsavelId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...doStripe(),
  ...carimbos,
});

/** O mesmo, para o plano Individual de uma pessoa. Quem grava são as funções mgb_assinatura_pessoal_*. */
export const assinaturasPessoais = pgTable('assinaturas_pessoais', {
  usuarioId: uuid().primaryKey().references(() => usuarios.id, { onDelete: 'cascade' }),
  ...doStripe(),
  ...carimbos,
});
