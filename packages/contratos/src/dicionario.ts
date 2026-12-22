import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';

/** O dicionário do músico: as palavras que as aulas e a banda usam, em português simples. */

export const TemaDoDicionario = z.enum(['notas', 'acordes', 'ritmo', 'instrumentos', 'voz', 'banda']);
export type TemaDoDicionario = z.infer<typeof TemaDoDicionario>;

export const TermoDoDicionario = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  termo: z.string(),
  /** Outros nomes da mesma coisa, que a busca também acha. */
  outros: z.array(z.string()),
  tema: TemaDoDicionario,
  texto: z.string(),
  /** Um exemplo para ouvir: cada passo são as notas MIDI tocadas juntas. */
  som: z.object({ legenda: z.string(), passos: z.array(z.array(z.number().int().min(33).max(88)).min(1)).min(1) }).nullable(),
  /** Ids de termos parecidos ou que ajudam a entender este. */
  veja: z.array(z.string()),
  /** As aulas que usam esta palavra, na ordem das trilhas. */
  aulas: z.array(z.object({ id: z.string(), titulo: z.string(), instrumento: InstrumentoEnsino })),
});
export type TermoDoDicionario = z.infer<typeof TermoDoDicionario>;

export const Dicionario = z.object({ itens: z.array(TermoDoDicionario) });
export type Dicionario = z.infer<typeof Dicionario>;
