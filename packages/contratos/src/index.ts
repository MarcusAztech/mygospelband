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

// ---------- Login por e-mail com código ----------

export const PedirCodigo = z.object({
  email: z.email().max(254),
});
export type PedirCodigo = z.infer<typeof PedirCodigo>;

export const Entrar = z.object({
  email: z.email().max(254),
  codigo: z.string().regex(/^\d{6}$/, 'O código tem 6 números'),
  aparelho: z.string().max(120).optional(),
});
export type Entrar = z.infer<typeof Entrar>;

export const Usuario = z.object({
  id: z.uuid(),
  nome: z.string(),
  email: z.string(),
});
export type Usuario = z.infer<typeof Usuario>;

export const Sessao = z.object({
  token: z.string(),
  contaNova: z.boolean(),
  usuario: Usuario,
});
export type Sessao = z.infer<typeof Sessao>;

export const PapelMembro = z.enum(['lider', 'musico', 'aluno', 'professor', 'admin']);
export type PapelMembro = z.infer<typeof PapelMembro>;

export const Eu = z.object({
  usuario: Usuario,
  igrejas: z.array(z.object({ id: z.uuid(), nome: z.string(), papel: PapelMembro })),
});
export type Eu = z.infer<typeof Eu>;
