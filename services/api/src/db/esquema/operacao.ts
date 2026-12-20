import { jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { carimbos, id } from './comum.js';
import { igrejas } from './igreja.js';
import { usuarios } from './identidade.js';

export const viaAuditoria = pgEnum('via_auditoria', ['app', 'api', 'mcp', 'sistema']);

/** Quem fez o quê, antes e depois, e por onde (app, API ou MCP). Só se insere; nunca se altera. */
export const auditoria = pgTable('auditoria', {
  id: id(),
  igrejaId: uuid().references(() => igrejas.id, { onDelete: 'cascade' }),
  usuarioId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
  acao: text().notNull(),
  entidade: text().notNull(),
  entidadeId: uuid(),
  antes: jsonb(),
  depois: jsonb(),
  via: viaAuditoria().notNull(),
  ...carimbos,
});
