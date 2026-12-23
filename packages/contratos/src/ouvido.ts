import { z } from 'zod';
import { camposDoEnvio } from './envio.js';

/** Treino de ouvido: o app toca acordes e a pessoa diz o que ouviu. As notas são números MIDI, para o app sintetizar; nunca há áudio gravado. */
const AcordeTocado = z.array(z.number().int().min(21).max(108)).min(3).max(6);

export const PerguntaOuvido = z.object({
  id: z.string(),
  /** modo: maior ou menor. acorde: qual acorde veio depois da tônica. sequencia: qual dos caminhos de quatro acordes tocou. */
  tipo: z.enum(['modo', 'acorde', 'sequencia']),
  pergunta: z.string(),
  /** De onde vieram os acordes, como: No tom de G, de "Nome da música". */
  contexto: z.string(),
  /** O acorde da tônica, tocado antes para situar o ouvido. Nulo quando não ajuda. */
  tonica: AcordeTocado.nullable(),
  opcoes: z.array(z.object({ rotulo: z.string(), acordes: z.array(AcordeTocado).min(1).max(4) })).min(2).max(4),
  /** Posição da opção que é tocada. */
  certa: z.number().int().min(0).max(3),
  explicacao: z.string(),
});
export type PerguntaOuvido = z.infer<typeof PerguntaOuvido>;

/** 1 fácil, 2 normal, 3 difícil. */
export const NivelOuvido = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type NivelOuvido = z.infer<typeof NivelOuvido>;

export const RodadaOuvido = z.object({
  nivel: NivelOuvido,
  /** Músicas dos cultos recentes e próximos que entraram na rodada. Vazio: a rodada usa tons comuns. */
  musicas: z.array(z.string()),
  perguntas: z.array(PerguntaOuvido),
});
export type RodadaOuvido = z.infer<typeof RodadaOuvido>;

export const RegistrarOuvido = z.object({ nota: z.number().int().min(0).max(100), ...camposDoEnvio });
export type RegistrarOuvido = z.infer<typeof RegistrarOuvido>;

export const OuvidoFeito = z.object({ nota: z.number().int(), minutos: z.number().int() });
export type OuvidoFeito = z.infer<typeof OuvidoFeito>;

/** Prática fora das aulas: conta minutos e dias seguidos, mas não é aula de nenhuma trilha nem muda nível. */
export const PraticaLivre = z.enum(['ouvido', 'intervalos', 'tonica', 'cifra', 'frases', 'graus', 'vozes', 'ritmo', 'eco', 'pulso', 'puxar', 'compasso', 'leitura', 'tom', 'escalas', 'batidas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar', 'numeros', 'aquecer', 'palavras']);
export type PraticaLivre = z.infer<typeof PraticaLivre>;
/** Para o treino rápido começar por uma música, no tom que ela tem naquele culto. Sem o culto, vale o mais próximo de hoje. */
export const MusicaDoTreinoRapido = z.object({ musicaId: z.uuid().optional(), cultoId: z.uuid().optional() });
export type MusicaDoTreinoRapido = z.infer<typeof MusicaDoTreinoRapido>;
export const RegistrarPraticaLivre = RegistrarOuvido.extend({
  tipo: PraticaLivre,
  /** Só para ouvido, intervalos, tonica, cifra, frases, ritmo, eco, pulso, puxar, compasso, leitura, tom, decorar, numeros e palavras: o nível da rodada feita. Sem ele, vale o normal. */
  nivel: NivelOuvido.optional(),
});
export type RegistrarPraticaLivre = z.infer<typeof RegistrarPraticaLivre>;
