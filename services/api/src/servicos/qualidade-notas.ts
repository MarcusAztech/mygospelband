import { QualidadeNotas } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { comContexto, type Banco } from '../db/cliente.js';

/** Notas contestadas, somando todo mundo. Nulo para quem não é revisor: a própria função do banco confere. */
export async function qualidadeDasNotas(banco: Banco, usuarioId: string): Promise<QualidadeNotas | null> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const { rows } = await tx.execute<{ q: unknown }>(sql`select mgb_qualidade_notas() as q`);
    if (!rows[0]?.q) return null;
    const itens = QualidadeNotas.shape.itens.parse(rows[0].q);
    const soma = (campo: 'total' | 'contestadas') => itens.reduce((s, i) => s + i[campo], 0);
    return { total: soma('total'), contestadas: soma('contestadas'), itens };
  });
}
