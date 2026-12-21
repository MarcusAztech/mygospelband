/** Prontidão do ministério: como cada músico escalado está nas músicas do culto. */
import { z } from 'zod';

export const EstadoPreparo = z.enum(['nao_comecei', 'treinando', 'pronta']);
export type EstadoPreparo = z.infer<typeof EstadoPreparo>;

/** Quanto cada estado vale no percentual. */
export const VALOR_PREPARO: Record<EstadoPreparo, number> = { nao_comecei: 0, treinando: 50, pronta: 100 };
/** Depois disso, "pronta" volta a valer como treinando e o app pede para rever. */
export const DIAS_PARA_REVER = 90;

export const MarcarPreparo = z.object({ estado: EstadoPreparo });
export const Preparo = z.object({
  musicaId: z.uuid(),
  estado: EstadoPreparo,
  /** Estava pronta, mas a marcação é antiga: vale uma passada antes do culto. */
  rever: z.boolean(),
});
export type Preparo = z.infer<typeof Preparo>;

export const PessoaProntidao = z.object({
  membroId: z.uuid(),
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  funcoes: z.array(z.string()),
  /** Média das músicas do culto; nulo quando o culto não tem músicas. */
  percentual: z.number().int().min(0).max(100).nullable(),
  musicas: z.array(Preparo.extend({ titulo: z.string(), tom: z.string().nullable() })),
});
export type PessoaProntidao = z.infer<typeof PessoaProntidao>;

/**
 * A liderança recebe a equipe toda, de quem mais precisa de ajuda para quem menos precisa.
 * Os demais recebem só o próprio preparo, com os percentuais da equipe nulos.
 */
export const ProntidaoCulto = z.object({
  cultoId: z.uuid(),
  percentual: z.number().int().min(0).max(100).nullable(),
  pessoas: z.array(PessoaProntidao),
  musicas: z.array(z.object({
    musicaId: z.uuid(),
    titulo: z.string(),
    tom: z.string().nullable(),
    percentual: z.number().int().min(0).max(100).nullable(),
  })),
});
export type ProntidaoCulto = z.infer<typeof ProntidaoCulto>;
