import { z } from 'zod';
import type { Culto } from './index.js';

/** Função de quem conduz o louvor: "Ministro", "Ministra", "Líder de louvor" ou "Dirigente". */
export function ehMinistro(funcao: string): boolean {
  const f = funcao.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  return f.startsWith('ministr') || f.includes('lider de louvor') || f.startsWith('dirigente');
}

/** A pessoa está escalada como ministro neste encontro e não recusou. */
export function ministraNoCulto(culto: Pick<Culto, 'escala'>, usuarioId: string | null | undefined): boolean {
  if (!usuarioId) return false;
  return culto.escala.some((e) => e.usuarioId === usuarioId && ehMinistro(e.funcao) && e.confirmacao !== 'recusado');
}

/** Quem monta o repertório: a liderança ou quem ministra naquele encontro. */
export function podeMontarRepertorio(culto: Pick<Culto, 'escala'>, usuarioId: string | null | undefined, lider: boolean): boolean {
  return lider || ministraNoCulto(culto, usuarioId);
}

/** Um encontro em que a pessoa ministra, e como está o repertório. */
export const MinhaMinistracao = z.object({
  cultoId: z.uuid(),
  data: z.string(),
  tipo: z.enum(['culto', 'ensaio', 'evento']),
  titulo: z.string().nullable(),
  local: z.string().nullable(),
  /** Quantas músicas o repertório já tem. */
  musicas: z.number().int(),
  /** Títulos na ordem, para mostrar sem abrir o encontro. */
  titulos: z.array(z.string()),
});
export type MinhaMinistracao = z.infer<typeof MinhaMinistracao>;
export const ListaMinistracoes = z.object({ itens: z.array(MinhaMinistracao) });
export type ListaMinistracoes = z.infer<typeof ListaMinistracoes>;

/** Encontros futuros em que a pessoa ministra, do mais perto ao mais longe. */
export function minhasMinistracoes(cultos: Culto[], usuarioId: string, agora: Date): MinhaMinistracao[] {
  return cultos
    .filter((c) => new Date(c.data).getTime() >= agora.getTime() && ministraNoCulto(c, usuarioId))
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((c) => ({
      cultoId: c.id, data: c.data, tipo: c.tipo, titulo: c.titulo, local: c.local,
      musicas: c.repertorio.length, titulos: c.repertorio.map((i) => i.titulo),
    }));
}
