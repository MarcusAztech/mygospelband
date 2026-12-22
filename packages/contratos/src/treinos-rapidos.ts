import { z } from 'zod';
import { NivelOuvido, PraticaLivre } from './ouvido.js';

/** As práticas fora das aulas, com o ponto em que a pessoa está em cada uma. */
export const TreinosRapidos = z.object({
  /** O dia em São Paulo, para o app contar há quanto tempo foi cada um. */
  hoje: z.iso.date(),
  itens: z.array(z.object({
    tipo: PraticaLivre,
    minutos: z.number().int(),
    /** O nível da próxima rodada; nulo nas que não têm nível. */
    nivel: NivelOuvido.nullable(),
    ultima: z.object({ nota: z.number().int(), dia: z.iso.date() }).nullable(),
    vezes: z.number().int(),
  })),
  /** A que nunca foi feita ou está parada há mais tempo; nula quando todas já foram feitas hoje. */
  sugestao: PraticaLivre.nullable(),
});
export type TreinosRapidos = z.infer<typeof TreinosRapidos>;
