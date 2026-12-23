import { date, index, integer, pgTable, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas, ministerios } from './igreja.js';
import { usuarios } from './identidade.js';

/**
 * Equipamentos do ministério (microfones, cabos, pedestais…), com estado: ok, com defeito, em conserto ou emprestado.
 * RLS (migração 0099): lê quem é do ministério ou da liderança; a liderança cadastra, muda e apaga;
 * quem é do ministério avisa defeito pela função mgb_avisar_defeito.
 */
export const ministerioEquipamentos = pgTable('ministerio_equipamentos', {
  id: id(),
  igrejaId: uuid().notNull().references(() => igrejas.id, { onDelete: 'cascade' }),
  ministerioId: uuid().notNull().references(() => ministerios.id, { onDelete: 'cascade' }),
  nome: text().notNull(),
  quantidade: integer().notNull().default(1),
  /** ok | defeito | conserto | emprestado */
  estado: text().notNull().default('ok'),
  /** O que aconteceu (defeito) ou com quem está (emprestado). */
  nota: text(),
  /** Emprestado: dia combinado para voltar (migração 0105). Some quando sai de "emprestado". */
  devolverAte: date({ mode: 'string' }),
  /** Dia em que a liderança foi lembrada do atraso (migração 0107). Mudar a data de devolver limpa a marca. */
  lembradoEm: date({ mode: 'string' }),
  /** Revisão periódica (migração 0108): de quantos em quantos meses revisar (trocar cordas, pilhas, conferir cabos). Nulo = não tem. */
  revisarCadaMeses: smallint(),
  /** Última revisão feita. Ligar a revisão sem data começa a contar de hoje. */
  revisadoEm: date({ mode: 'string' }),
  /** Dia em que a liderança foi lembrada da revisão vencida. Marcar como revisado limpa. */
  revisaoLembradaEm: date({ mode: 'string' }),
  alteradoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  ...carimbos,
}, (t) => [
  index('ministerio_equipamentos_igreja_id_idx').on(t.igrejaId),
  index('ministerio_equipamentos_ministerio_id_idx').on(t.ministerioId),
  index('ministerio_equipamentos_alterado_por_idx').on(t.alteradoPor),
]);
