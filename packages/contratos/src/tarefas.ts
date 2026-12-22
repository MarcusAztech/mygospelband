import { z } from 'zod';

/** Quem ficou com a tarefa (pessoa da igreja). */
export const ResponsavelTarefa = z.object({ id: z.uuid(), nome: z.string(), avatar: z.string().nullable() });
export type ResponsavelTarefa = z.infer<typeof ResponsavelTarefa>;

/** Tarefa de um encontro: levar os cabos, ligar o som, buscar a água... */
export const TarefaCulto = z.object({
  id: z.uuid(),
  texto: z.string(),
  ordem: z.number().int(),
  /** Vazio = qualquer pessoa da escala pode fazer. */
  responsavel: ResponsavelTarefa.nullable(),
  feita: z.boolean(),
  feitaPor: z.string().nullable(),
  /** A conta que pediu pode marcar como feita (responsável, liderança ou alguém da escala quando não tem responsável). */
  possoMarcar: z.boolean(),
});
export type TarefaCulto = z.infer<typeof TarefaCulto>;

export const ListaTarefas = z.object({ itens: z.array(TarefaCulto) });
export type ListaTarefas = z.infer<typeof ListaTarefas>;

export const CriarTarefa = z.object({
  texto: z.string().trim().min(2).max(200),
  responsavelId: z.uuid().nullable().optional(),
});
export type CriarTarefa = z.infer<typeof CriarTarefa>;

export const AlterarTarefa = z.object({
  texto: z.string().trim().min(2).max(200).optional(),
  responsavelId: z.uuid().nullable().optional(),
  ordem: z.number().int().min(0).max(999).optional(),
});
export type AlterarTarefa = z.infer<typeof AlterarTarefa>;

export const MarcarTarefa = z.object({ feita: z.boolean() });
export type MarcarTarefa = z.infer<typeof MarcarTarefa>;

/** Tarefa minha (ou da minha escala, sem responsável) num encontro que ainda vai acontecer. */
export const MinhaTarefa = TarefaCulto.extend({
  culto: z.object({ id: z.uuid(), data: z.string(), titulo: z.string().nullable(), tipo: z.string() }),
});
export type MinhaTarefa = z.infer<typeof MinhaTarefa>;

export const ListaMinhasTarefas = z.object({ itens: z.array(MinhaTarefa) });
export type ListaMinhasTarefas = z.infer<typeof ListaMinhasTarefas>;

/** Regra de quem marca: o responsável, a liderança, ou quem está na escala quando a tarefa é de todos. */
export function podeMarcarTarefa(t: { responsavelId: string | null }, eu: { usuarioId: string; lideranca: boolean; naEscala: boolean }): boolean {
  if (eu.lideranca) return true;
  if (t.responsavelId) return t.responsavelId === eu.usuarioId;
  return eu.naEscala;
}

/** "2 de 5 feitas" / "Tudo feito" / "Nenhuma tarefa". */
export function fraseDasTarefas(itens: ReadonlyArray<{ feita: boolean }>): string {
  if (itens.length === 0) return 'Nenhuma tarefa';
  const feitas = itens.filter((t) => t.feita).length;
  if (feitas === itens.length) return itens.length === 1 ? 'Tarefa feita' : 'Tudo feito';
  return `${feitas} de ${itens.length} ${itens.length === 1 ? 'feita' : 'feitas'}`;
}
