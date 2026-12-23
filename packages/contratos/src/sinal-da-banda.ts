import { z } from 'zod';
import { Tom } from './musicas.js';

/* Recado rápido de quem lidera para a banda, no meio da música, sem falar no microfone. Não é guardado: some sozinho. */

export const TipoSinal = z.enum(['parte', 'tom', 'repete', 'segura', 'baixo', 'cresce', 'so_voz', 'espontaneo', 'acaba', 'proxima']);
export type TipoSinal = z.infer<typeof TipoSinal>;

export const MandarSinal = z.object({
  tipo: TipoSinal,
  /** Para onde a banda vai. Só com o tipo `parte`. */
  parte: z.string().trim().min(1).max(30).optional(),
  /** O tom novo. Só com o tipo `tom`. */
  tom: Tom.optional(),
}).refine((s) => (s.tipo === 'parte') === (s.parte !== undefined), { message: 'Diga a parte só quando o recado é ir para ela.', path: ['parte'] })
  .refine((s) => (s.tipo === 'tom') === (s.tom !== undefined), { message: 'Diga o tom só quando o recado é mudar de tom.', path: ['tom'] });
export type MandarSinal = z.infer<typeof MandarSinal>;

export const EstadoSinal = z.object({
  /** Muda a cada recado, mesmo repetido. "0" = ninguém mandou nada. */
  versao: z.string(),
  sinal: z.object({
    tipo: TipoSinal, parte: z.string().optional(), tom: z.string().optional(),
    por: z.object({ id: z.uuid(), nome: z.string() }).nullable(),
    /** Há quantos ms foi mandado, na conta do servidor: quem abre a tela depois não vê recado velho. */
    haMs: z.number().min(0),
  }).nullable(),
});
export type EstadoSinal = z.infer<typeof EstadoSinal>;

/** Quanto tempo o recado fica na tela. */
export const SINAL_VALE_MS = 20_000;

const TEXTO: Record<Exclude<TipoSinal, 'parte' | 'tom'>, string> = {
  repete: 'Repete esta parte', segura: 'Segura aqui', baixo: 'Mais baixo', cresce: 'Cresce', so_voz: 'Só voz',
  espontaneo: 'Momento espontâneo', acaba: 'Vai acabar', proxima: 'Direto para a próxima',
};
export const textoDoSinal = (s: Pick<MandarSinal, 'tipo' | 'parte' | 'tom'>): string =>
  (s.tipo === 'parte' ? `Vamos para: ${s.parte}` : s.tipo === 'tom' ? `Tom novo: ${s.tom}` : TEXTO[s.tipo]);
/** Os que valem em qualquer música, na ordem dos botões. */
export const SINAIS_DE_SEMPRE = TipoSinal.options.filter((t) => t !== 'parte' && t !== 'tom');
