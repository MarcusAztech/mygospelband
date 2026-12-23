import { z } from 'zod';
import { NivelOuvido, PraticaLivre } from './ouvido.js';

/** As práticas fora das aulas, com o ponto em que a pessoa está em cada uma. */
export const TreinosRapidos = z.object({
  /** O dia em São Paulo, para o app contar há quanto tempo foi cada um. */
  hoje: z.iso.date(),
  itens: z.array(z.object({
    tipo: PraticaLivre,
    minutos: z.number().int(),
    /** Serve para algum instrumento que a pessoa toca. Verdadeiro em todas quando ela ainda não disse o que toca. */
    paraMim: z.boolean(),
    /** O nível da próxima rodada; nulo nas que não têm nível. */
    nivel: NivelOuvido.nullable(),
    ultima: z.object({ nota: z.number().int(), dia: z.iso.date() }).nullable(),
    vezes: z.number().int(),
  })),
  /** Entre as que servem para mim: a primeira do dia retoma a que ficou abaixo de 70 ou, sem nenhuma, ataca o que mais escapa nas aulas e músicas; depois, a que nunca foi feita ou está parada há mais tempo. Nula quando todas já foram feitas hoje. */
  sugestao: PraticaLivre.nullable(),
  /** Por que essa, numa frase para a pessoa. Nula quando ela só nunca foi feita. */
  motivoDaSugestao: z.string().nullable(),
});
export type TreinosRapidos = z.infer<typeof TreinosRapidos>;

/** As últimas notas de cada prática que a pessoa já fez, da mais antiga para a mais nova. */
export const EvolucaoDosTreinos = z.object({
  itens: z.array(z.object({
    tipo: PraticaLivre,
    feitas: z.array(z.object({ nota: z.number().int(), dia: z.iso.date(), nivel: NivelOuvido.nullable() })).min(1),
  })),
});
export type EvolucaoDosTreinos = z.infer<typeof EvolucaoDosTreinos>;
