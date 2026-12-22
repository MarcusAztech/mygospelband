import { z } from 'zod';
import { REGRA_FIXA } from './dias-fixos.js';

const Instrumento = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);

/**
 * Escala fixa do ministério: "Ana no teclado todo 1º domingo do mês".
 * Na sugestão da escala e no "Montar o mês", quem tem lugar fixo entra primeiro nos encontros do ministério
 * que caem na regra, se estiver livre (sem indisponibilidade, limite do mês ou outro encontro perto).
 * `recorrencia` usa o mesmo pedaço de RRULE dos dias fixos (ver dias-fixos.ts).
 */
export const EscalaFixa = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  membroId: z.uuid(),
  nome: z.string(),
  instrumento: Instrumento,
  recorrencia: z.string().regex(REGRA_FIXA),
  /** "Todo 1º domingo do mês". */
  descricao: z.string(),
});
export type EscalaFixa = z.infer<typeof EscalaFixa>;

export const ListaEscalasFixas = z.object({ itens: z.array(EscalaFixa) });
export type ListaEscalasFixas = z.infer<typeof ListaEscalasFixas>;

export const CriarEscalaFixa = z.object({
  membroId: z.uuid(),
  instrumento: Instrumento,
  recorrencia: z.string().regex(REGRA_FIXA),
});
export type CriarEscalaFixa = z.infer<typeof CriarEscalaFixa>;

/** Os lugares fixos da própria pessoa na igreja, em todos os ministérios. */
export const MeusLugaresFixos = z.object({
  itens: z.array(z.object({ id: z.uuid(), ministerioId: z.uuid(), ministerio: z.string(), instrumento: Instrumento, descricao: z.string() })),
});
export type MeusLugaresFixos = z.infer<typeof MeusLugaresFixos>;

/** Encontros que vêm aí em que alguém com lugar fixo ainda não está na escala: nao_pode = marcou que não pode; outro = só não foi escalado. */
export const LugaresFixosFora = z.object({
  itens: z.array(z.object({
    cultoId: z.uuid(), data: z.iso.datetime({ offset: true }), nome: z.string(), funcao: z.string(),
    motivo: z.enum(['nao_pode', 'outro']),
  })),
});
export type LugaresFixosFora = z.infer<typeof LugaresFixosFora>;
