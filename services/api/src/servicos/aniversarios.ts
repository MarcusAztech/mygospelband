import { diasAteAniversario, type Aniversariante } from '@mgb/contratos';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { membros, ministerioMembros, usuarios } from '../db/esquema/index.js';

/**
 * Quem da igreja faz aniversário nos próximos `dias` (0 = só hoje), do mais perto ao mais longe.
 * Só aparece quem marcou o aniversário no perfil; menores de 16 ficam de fora (ADR 0003).
 * Com `ministerioId`, só quem participa daquele ministério.
 */
export async function listarAniversariantes(tx: Transacao, igrejaId: string, agora: Date, dias: number, ministerioId?: string): Promise<Aniversariante[]> {
  const linhas = await tx.select({
    usuarioId: usuarios.id, nome: usuarios.nome, avatar: usuarios.avatar, aniversario: usuarios.aniversario,
  })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, igrejaId), isNotNull(usuarios.aniversario), eq(usuarios.eMenor, false),
      ministerioId ? sql`EXISTS (SELECT 1 FROM ${ministerioMembros} mm WHERE mm.membro_id = ${membros.id} AND mm.ministerio_id = ${ministerioId})` : undefined));
  return linhas
    .map((l) => ({ ...l, aniversario: l.aniversario!, emDias: diasAteAniversario(l.aniversario!, agora) }))
    .filter((l) => l.emDias <= dias)
    .sort((a, b) => a.emDias - b.emDias || a.nome.localeCompare(b.nome, 'pt-BR'));
}
