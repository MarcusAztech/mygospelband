import { z } from 'zod';

/** Mensagem da conversa do ministério. Apagada vem sem texto. */
export const MensagemConversa = z.object({
  id: z.uuid(),
  texto: z.string().nullable(),
  apagada: z.boolean(),
  autor: z.object({ id: z.uuid(), nome: z.string(), avatar: z.string().nullable() }).nullable(),
  minha: z.boolean(),
  podeApagar: z.boolean(),
  criadoEm: z.string(),
});
export type MensagemConversa = z.infer<typeof MensagemConversa>;

/** Da mais velha para a mais nova. `antes` é o cursor para buscar as anteriores (nulo = não há mais). */
export const PaginaConversa = z.object({ itens: z.array(MensagemConversa), antes: z.string().nullable() });
export type PaginaConversa = z.infer<typeof PaginaConversa>;

export const EnviarMensagem = z.object({ texto: z.string().trim().min(1).max(2000) });
export type EnviarMensagem = z.infer<typeof EnviarMensagem>;

/** Conversas que a conta pode abrir, com a última mensagem de cada uma. */
export const ResumoConversa = z.object({
  ministerioId: z.uuid(),
  ministerio: z.string(),
  ultima: z.object({ texto: z.string().nullable(), autor: z.string().nullable(), criadoEm: z.string() }).nullable(),
});
export type ResumoConversa = z.infer<typeof ResumoConversa>;
export const ListaConversas = z.object({ itens: z.array(ResumoConversa) });
export type ListaConversas = z.infer<typeof ListaConversas>;

/** Há mensagem nova desde a última vez que a pessoa abriu? (o app guarda "lida até" no aparelho). */
export function temNovidade(ultima: { criadoEm: string } | null, lidaAte: string | null | undefined): boolean {
  if (!ultima) return false;
  return !lidaAte || new Date(ultima.criadoEm).getTime() > new Date(lidaAte).getTime();
}

/** Junta mensagens novas (do polling) às que já estão na tela, sem repetir e na ordem. */
export function juntarMensagens<T extends { id: string; criadoEm: string }>(atuais: T[], novas: T[]): T[] {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  for (const m of novas) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
}
