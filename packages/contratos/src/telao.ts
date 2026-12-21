import { z } from 'zod';

/** Uma tela do telão: o título da música ou algumas linhas de letra. */
export const TelaTelao = z.object({
  musica: z.number().int(),
  titulo: z.string().max(200),
  parte: z.string().max(200).nullable(),
  linhas: z.array(z.string().max(1000)).min(1).max(8),
  abertura: z.boolean(),
  /** Lugar da tela no culto: separa o refrão repetido para quem acompanha a cifra. */
  indice: z.number().int().min(0).max(5000).optional(),
});
export type TelaTelao = z.infer<typeof TelaTelao>;

/** Quem controla manda o que vai ao projetor. `tela` nula apaga; `ativo` falso devolve o projetor ao computador. */
export const ComandarTelao = z.object({ ativo: z.boolean(), tela: TelaTelao.nullable() });
export type ComandarTelao = z.infer<typeof ComandarTelao>;

/** `versao` muda a cada comando: o projetor manda a última que viu e espera a próxima. */
export const EstadoTelao = ComandarTelao.extend({ versao: z.string() });
export type EstadoTelao = z.infer<typeof EstadoTelao>;
