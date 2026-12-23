import { z } from 'zod';
import { camposDoEnvio } from './envio.js';

/** Um minuto trocando entre dois acordes, para violão e guitarra. */
export const SEGUNDOS_DA_TROCA = 60;
/** Trocas em um minuto que valem nota 100. */
export const META_DE_TROCAS = 30;

const NomeSimples = z.string().regex(/^[A-G][#b]?m?$/, 'Escreva o acorde como G, F# ou Em.');
/** `casas` vai da corda mais grossa para a mais fina; nulo é corda que não se toca. */
const AcordeDaTroca = z.object({ nome: z.string(), casas: z.array(z.number().int().min(0).max(24).nullable()).length(6) });

export const ParDeAcordes = z.object({
  de: AcordeDaTroca,
  para: AcordeDaTroca,
  /** Música do culto em que um acorde vem depois do outro; nula nos pares comuns. */
  musica: z.string().nullable(),
  recorde: z.number().int().nullable(),
  ultima: z.number().int().nullable(),
  vezes: z.number().int(),
});
export type ParDeAcordes = z.infer<typeof ParDeAcordes>;
export const ListaParesDeAcordes = z.object({ itens: z.array(ParDeAcordes).min(1) });
export type ListaParesDeAcordes = z.infer<typeof ListaParesDeAcordes>;

export const RegistrarTrocas = z.object({ de: NomeSimples, para: NomeSimples, trocas: z.number().int().min(0).max(240), ...camposDoEnvio })
  .refine((t) => t.de !== t.para, { message: 'Escolha dois acordes diferentes.', path: ['para'] });
export type RegistrarTrocas = z.infer<typeof RegistrarTrocas>;

export const TrocasFeitas = z.object({
  nota: z.number().int(), minutos: z.number().int(), recorde: z.number().int(),
  /** Passou do recorde que já tinha; falso na primeira vez. */
  bateuRecorde: z.boolean(),
});
export type TrocasFeitas = z.infer<typeof TrocasFeitas>;
