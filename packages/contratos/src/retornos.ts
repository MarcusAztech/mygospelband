import { z } from 'zod';

/** Nota do encontro: 1 = dá para melhorar, 2 = foi bem, 3 = foi demais. */
export const NotaEncontro = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type NotaEncontro = z.infer<typeof NotaEncontro>;
export const NOMES_NOTA: Record<NotaEncontro, string> = { 1: 'Dá para melhorar', 2: 'Foi bem', 3: 'Foi demais' };

/** Dias depois do encontro em que ainda dá para contar como foi. */
export const DIAS_PARA_CONTAR = 14;

export const DarRetorno = z.object({
  nota: NotaEncontro,
  funcionou: z.string().trim().max(500).nullish(),
  melhorar: z.string().trim().max(500).nullish(),
});
export type DarRetorno = z.infer<typeof DarRetorno>;

export const Retorno = z.object({
  nota: NotaEncontro,
  funcionou: z.string().nullable(),
  melhorar: z.string().nullable(),
  alteradoEm: z.string(),
});
export type Retorno = z.infer<typeof Retorno>;

/** O meu retorno de um encontro e se ainda posso dar/mudar. */
export const MeuRetorno = z.object({ podeContar: z.boolean(), motivo: z.string().nullable(), retorno: Retorno.nullable() });
export type MeuRetorno = z.infer<typeof MeuRetorno>;

export const RetornoDeAlguem = Retorno.extend({ pessoa: z.object({ id: z.uuid(), nome: z.string(), avatar: z.string().nullable() }) });
export const RetornosDoEncontro = z.object({
  itens: z.array(RetornoDeAlguem),
  resumo: z.object({ responderam: z.number().int(), naEscala: z.number().int(), media: z.number().nullable(), contagem: z.record(z.string(), z.number().int()) }),
});
export type RetornosDoEncontro = z.infer<typeof RetornosDoEncontro>;

/** Encontros recentes em que toquei e ainda não contei como foi. */
export const EncontroSemRetorno = z.object({ cultoId: z.uuid(), data: z.string(), titulo: z.string().nullable(), tipo: z.string() });
export const ListaSemRetorno = z.object({ itens: z.array(EncontroSemRetorno) });
export type ListaSemRetorno = z.infer<typeof ListaSemRetorno>;

/** Pode contar como foi? Só depois que o encontro começou e até DIAS_PARA_CONTAR dias. */
export function janelaDeRetorno(data: string | Date, agora = new Date()): 'cedo' | 'aberta' | 'fechada' {
  const t = new Date(data).getTime();
  if (agora.getTime() < t) return 'cedo';
  return agora.getTime() - t <= DIAS_PARA_CONTAR * 86_400_000 ? 'aberta' : 'fechada';
}

/** Resumo das notas: média com uma casa e contagem por nota. */
export function resumirNotas(notas: number[]): { media: number | null; contagem: Record<string, number> } {
  const contagem: Record<string, number> = { 1: 0, 2: 0, 3: 0 };
  for (const n of notas) contagem[n] = (contagem[n] ?? 0) + 1;
  const media = notas.length ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : null;
  return { media, contagem };
}
