import { z } from 'zod';

const Instrumento = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);

// ---------- Avatar em pixel art ----------

/**
 * Avatar 16x16 gerado no aparelho a partir da foto (a foto não sai do aparelho).
 * Formato: "p1:" + paleta de 1 a 8 cores (hex sem #, separadas por vírgula) + ":" + 256 índices
 * da paleta, linha por linha, de cima para baixo ("." = transparente).
 */
export const AVATAR_LADO = 16;
export const AvatarPixel = z.string().regex(/^p1:[0-9A-F]{6}(,[0-9A-F]{6}){0,7}:[0-7.]{256}$/);
export const DefinirAvatar = z.object({ avatar: AvatarPixel.nullable() });
export type DefinirAvatar = z.infer<typeof DefinirAvatar>;

// ---------- Ministérios ----------

export const NivelMinisterio = z.enum(['iniciante', 'intermediario', 'avancado', 'misto']);
export type NivelMinisterio = z.infer<typeof NivelMinisterio>;

export const Encontro = z.object({
  /** 0 = domingo … 6 = sábado. */
  dia: z.number().int().min(0).max(6),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  nome: z.string().trim().min(2).max(60),
});
export type Encontro = z.infer<typeof Encontro>;

export const MembroDoMinisterio = z.object({
  membroId: z.uuid(),
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  instrumentos: z.array(Instrumento),
});
export type MembroDoMinisterio = z.infer<typeof MembroDoMinisterio>;

export const Ministerio = z.object({
  id: z.uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  local: z.string().nullable(),
  encontros: z.array(Encontro),
  tipoBanda: z.string().nullable(),
  nivel: NivelMinisterio.nullable(),
  cor: z.string().nullable(),
  liderId: z.uuid().nullable(),
  membros: z.array(MembroDoMinisterio),
  /** Data do próximo culto ou ensaio marcado para este ministério. */
  proximoCulto: z.string().nullable(),
});
export type Ministerio = z.infer<typeof Ministerio>;

export const ListaMinisterios = z.object({ itens: z.array(Ministerio) });
export type ListaMinisterios = z.infer<typeof ListaMinisterios>;

export const SalvarMinisterio = z.object({
  nome: z.string().trim().min(2).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  local: z.string().trim().max(120).nullable().optional(),
  encontros: z.array(Encontro).max(14).optional(),
  tipoBanda: z.string().trim().max(60).nullable().optional(),
  nivel: NivelMinisterio.nullable().optional(),
  cor: z.string().regex(/^#[0-9A-F]{6}$/).nullable().optional(),
  liderId: z.uuid().nullable().optional(),
});
export type SalvarMinisterio = z.infer<typeof SalvarMinisterio>;

export const DefinirMembrosMinisterio = z.object({
  membros: z.array(z.object({ membroId: z.uuid(), instrumentos: z.array(Instrumento).max(7) })).max(200),
});
export type DefinirMembrosMinisterio = z.infer<typeof DefinirMembrosMinisterio>;

// ---------- Instrumentos da igreja ----------

export const InstrumentoIgreja = z.object({
  id: z.uuid(),
  instrumento: Instrumento,
  nome: z.string(),
  quantidade: z.number().int(),
});
export type InstrumentoIgreja = z.infer<typeof InstrumentoIgreja>;

export const ListaInstrumentosIgreja = z.object({ itens: z.array(InstrumentoIgreja) });
export type ListaInstrumentosIgreja = z.infer<typeof ListaInstrumentosIgreja>;

export const DefinirInstrumentosIgreja = z.object({
  itens: z.array(z.object({
    instrumento: Instrumento,
    nome: z.string().trim().min(2).max(60),
    quantidade: z.number().int().min(1).max(99).default(1),
  })).max(60),
});
export type DefinirInstrumentosIgreja = z.infer<typeof DefinirInstrumentosIgreja>;
