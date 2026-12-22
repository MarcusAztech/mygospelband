import { diasAteAniversario, type Aniversariante } from '@mgb/contratos';
import { and, eq, isNotNull } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { membros, usuarios } from '../db/esquema/index.js';

/**
 * Quem da igreja faz aniversário nos próximos `dias` (0 = só hoje), do mais perto ao mais longe.
 * Só aparece quem marcou o aniversário no perfil; menores de 16 ficam de fora (ADR 0003).
 */
export async function listarAniversariantes(tx: Transacao, igrejaId: string, agora: Date, dias: number): Promise<Aniversariante[]> {
  const linhas = await tx.select({
    usuarioId: usuarios.id, nome: usuarios.nome, avatar: usuarios.avatar, aniversario: usuarios.aniversario,
  })
    .from(membros)
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(eq(membros.igrejaId, igrejaId), isNotNull(usuarios.aniversario), eq(usuarios.eMenor, false)));
  return linhas
    .map((l) => ({ ...l, aniversario: l.aniversario!, emDias: diasAteAniversario(l.aniversario!, agora) }))
    .filter((l) => l.emDias <= dias)
    .sort((a, b) => a.emDias - b.emDias || a.nome.localeCompare(b.nome, 'pt-BR'));
}
