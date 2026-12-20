/**
 * Contratos compartilhados entre API, app e site.
 * A API valida entrada e saída com estes esquemas e gera o OpenAPI a partir deles,
 * então o app e a documentação nunca divergem do servidor.
 */
import { z } from 'zod';

export const Saude = z.object({
  situacao: z.enum(['ok', 'degradado']),
  versao: z.string(),
  banco: z.enum(['ok', 'fora']),
});
export type Saude = z.infer<typeof Saude>;

/** As três camadas do catálogo: "Nosso" (oficial), "Da comunidade" e "Da igreja". */
export const CamadaMusica = z.enum(['nosso', 'comunidade', 'igreja']);
export type CamadaMusica = z.infer<typeof CamadaMusica>;

export const Musica = z.object({
  id: z.uuid(),
  titulo: z.string(),
  autores: z.array(z.string()),
  camada: CamadaMusica,
  tomOriginal: z.string().nullable(),
  bpm: z.number().int().nullable(),
});
export type Musica = z.infer<typeof Musica>;

export const ListaMusicas = z.object({
  itens: z.array(Musica),
});
export type ListaMusicas = z.infer<typeof ListaMusicas>;

export const Erro = z.object({
  erro: z.string(),
  mensagem: z.string(),
});
export type Erro = z.infer<typeof Erro>;
