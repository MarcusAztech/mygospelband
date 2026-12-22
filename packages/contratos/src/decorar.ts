import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Decorar a música: olhar os acordes de uma parte, esconder e escrever de memória. Notas são números MIDI, para o app sintetizar. */
export const TrechoParaDecorar = z.object({
  id: z.string(),
  /** Como está na cifra: "Refrão". Nulo quando ela não diz ou quando o trecho é do treino. */
  parte: z.string().nullable(),
  /** Parte comprida vem em pedaços: este é o `pedaco` de `pedacos`. */
  pedaco: z.number().int().min(1),
  pedacos: z.number().int().min(1),
  /** Quantas vezes a sequência se repete na parte. */
  vezes: z.number().int().min(1),
  /** Os acordes que a pessoa pode escrever, sem a ordem da música. */
  opcoes: z.array(z.object({ nome: z.string(), notas: z.array(z.number().int().min(36).max(96)).min(3).max(4) })).min(3).max(12),
  /** Na ordem em que tocam: posições em `opcoes`. */
  certos: z.array(z.number().int().min(0)).min(3).max(8),
  /** Lugares que continuam escritos quando o resto some. */
  dados: z.array(z.number().int().min(0)),
});
export type TrechoParaDecorar = z.infer<typeof TrechoParaDecorar>;

export const RodadaDecorar = z.object({
  nivel: NivelOuvido,
  /** Nulo: sem música com cifra nos cultos, o treino usa caminhos comuns. */
  musica: z.object({ id: z.string(), titulo: z.string() }).nullable(),
  tom: z.string(),
  /** Verdadeiro: a pessoa olha antes. Falso: já começa escondido, e olhar vale metade. */
  olharAntes: z.boolean(),
  /** As músicas dos cultos recentes e próximos que dá para decorar, contando a desta rodada. */
  musicas: z.array(z.object({ id: z.string(), titulo: z.string() })),
  trechos: z.array(TrechoParaDecorar).min(1).max(4),
});
export type RodadaDecorar = z.infer<typeof RodadaDecorar>;
