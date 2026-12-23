import { z } from 'zod';

/** Um dos primeiros passos no ministério (ex.: "Conhecer o repertório"), que a liderança define e cada pessoa marca. */
export const PassoMinisterio = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  titulo: z.string(),
  ordem: z.number().int(),
  /** Quem pediu já marcou este passo. */
  feito: z.boolean(),
  /** Quantas pessoas do ministério já fizeram (só para a liderança; null para os outros). */
  quantosFizeram: z.number().int().nullable(),
});
export type PassoMinisterio = z.infer<typeof PassoMinisterio>;

export const ListaPassosMinisterio = z.object({
  /** Quem pediu é da liderança (cria, muda e apaga os passos). */
  lideranca: z.boolean(),
  /** Quem pediu é do ministério (marca os seus passos). */
  doMinisterio: z.boolean(),
  itens: z.array(PassoMinisterio),
});
export type ListaPassosMinisterio = z.infer<typeof ListaPassosMinisterio>;

export const CriarPasso = z.object({ titulo: z.string().trim().min(3).max(120) });
export type CriarPasso = z.infer<typeof CriarPasso>;

export const MudarPasso = z.object({
  titulo: z.string().trim().min(3).max(120).optional(),
  ordem: z.number().int().min(0).max(100).optional(),
});
export type MudarPasso = z.infer<typeof MudarPasso>;

/** Para a liderança: como cada pessoa do ministério está nos primeiros passos. */
export const PassosDasPessoas = z.object({
  total: z.number().int(),
  itens: z.array(z.object({
    usuarioId: z.uuid(),
    nome: z.string(),
    feitos: z.number().int(),
  })),
});
export type PassosDasPessoas = z.infer<typeof PassosDasPessoas>;

/** Copia os primeiros passos de outro ministério (os que ainda não existem com o mesmo título vão para o fim). */
export const CopiarPassos = z.object({ deMinisterioId: z.uuid() });
export type CopiarPassos = z.infer<typeof CopiarPassos>;

/** Cada ministério tem no máximo tantos primeiros passos. */
export const MAX_PASSOS_MINISTERIO = 12;

/** Para o Hoje: em cada ministério da pessoa com passo por fazer, o próximo. */
export const PassosPendentes = z.object({
  itens: z.array(z.object({
    ministerioId: z.uuid(),
    ministerio: z.string(),
    feitos: z.number().int(),
    total: z.number().int(),
    proximo: z.object({ id: z.uuid(), titulo: z.string() }),
  })),
});
export type PassosPendentes = z.infer<typeof PassosPendentes>;
