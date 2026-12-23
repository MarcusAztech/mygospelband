import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Ler o que uma palavra do dicionário quer dizer e achar qual é. */
export const PerguntaDePalavra = z.object({
  /** O id no dicionário, para abrir a palavra depois. */
  termoId: z.string(),
  /** A explicação, com ___ no lugar da própria palavra. */
  texto: z.string(),
  opcoes: z.array(z.object({ rotulo: z.string() })).min(3).max(4),
  certa: z.number().int().min(0).max(3),
  explicacao: z.string(),
});
export type PerguntaDePalavra = z.infer<typeof PerguntaDePalavra>;

export const RodadaPalavras = z.object({ nivel: NivelOuvido, perguntas: z.array(PerguntaDePalavra) });
export type RodadaPalavras = z.infer<typeof RodadaPalavras>;
