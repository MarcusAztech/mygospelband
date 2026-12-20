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

// ---------- Igrejas, convites e membros ----------

export const CriarIgreja = z.object({
  nome: z.string().trim().min(3).max(120),
});
export type CriarIgreja = z.infer<typeof CriarIgreja>;

export const IgrejaCriada = z.object({ id: z.uuid(), nome: z.string(), subdominio: z.string() });
export type IgrejaCriada = z.infer<typeof IgrejaCriada>;

export const CriarConvite = z.object({
  papel: z.enum(['musico', 'aluno', 'professor']).default('musico'),
  validadeDias: z.number().int().min(1).max(30).default(7),
});
export type CriarConvite = z.infer<typeof CriarConvite>;

export const Convite = z.object({ codigo: z.string(), papel: PapelMembro, expiraEm: z.string() });
export type Convite = z.infer<typeof Convite>;

export const AceitarConvite = z.object({ codigo: z.string().trim().min(4).max(32) });
export type AceitarConvite = z.infer<typeof AceitarConvite>;

export const Instrumento = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);
export type Instrumento = z.infer<typeof Instrumento>;

export const Membro = z.object({
  id: z.uuid(),
  usuarioId: z.uuid(),
  nome: z.string(),
  papel: PapelMembro,
  instrumentos: z.array(Instrumento),
});
export type Membro = z.infer<typeof Membro>;

export const ListaMembros = z.object({ itens: z.array(Membro) });
export type ListaMembros = z.infer<typeof ListaMembros>;
