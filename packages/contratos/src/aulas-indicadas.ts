import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';

/** A liderança indica uma aula a alguém da igreja. Ela só fica sabendo se a aula foi feita depois do pedido, nunca a nota. */
export const IndicarAula = z.object({
  aulaId: z.string().regex(/^[a-z]+-\d+-\d+$/),
  recado: z.string().trim().max(200).optional(),
});
export type IndicarAula = z.infer<typeof IndicarAula>;

export const AulaIndicada = z.object({
  id: z.uuid(),
  aulaId: z.string(),
  titulo: z.string(),
  instrumento: InstrumentoEnsino,
  recado: z.string().nullable(),
  /** Quem indicou; nulo quando a conta foi apagada. */
  indicadaPor: z.string().nullable(),
  criadoEm: z.iso.datetime(),
  /** Quando a pessoa passou na aula depois do pedido. */
  feitaEm: z.iso.datetime().nullable(),
});
export type AulaIndicada = z.infer<typeof AulaIndicada>;
export const AulasIndicadas = z.object({ itens: z.array(AulaIndicada) });
export type AulasIndicadas = z.infer<typeof AulasIndicadas>;
/** As abertas da própria pessoa, juntando as igrejas dela. */
export const MinhasAulasIndicadas = z.object({ itens: z.array(AulaIndicada.extend({ igreja: z.string() })) });
export type MinhasAulasIndicadas = z.infer<typeof MinhasAulasIndicadas>;

export const MAX_AULAS_INDICADAS = 10;

/** Como a indicação aparece no treino de hoje de quem recebeu. */
export const motivoDaIndicacao = ({ indicadaPor, recado }: Pick<AulaIndicada, 'indicadaPor' | 'recado'>): string =>
  `${indicadaPor ? `${indicadaPor.split(' ')[0]} indicou` : 'A liderança indicou'} esta aula${recado ? `: "${recado}"` : '.'}`;

/** A mesma aula para várias pessoas. */
export const IndicarEmGrupo = IndicarAula.extend({ membroIds: z.array(z.uuid()).min(1).max(100) });
export type IndicarEmGrupo = z.infer<typeof IndicarEmGrupo>;
export const IndicacaoEmGrupo = z.object({
  indicadas: z.number().int(),
  /** Quem já tinha esta aula por fazer, ou já está com o máximo em aberto. */
  puladas: z.array(z.object({ membroId: z.uuid(), nome: z.string(), motivo: z.enum(['ja_indicada', 'demais']) })),
});
export type IndicacaoEmGrupo = z.infer<typeof IndicacaoEmGrupo>;

/** O que a liderança indicou nos últimos 60 dias, por aula. Cada pessoa aparece uma vez, com o pedido mais novo. */
export const AulasDaIgreja = z.object({
  itens: z.array(z.object({
    aulaId: z.string(), titulo: z.string(), instrumento: InstrumentoEnsino, feitas: z.number().int(),
    pessoas: z.array(z.object({ membroId: z.uuid(), nome: z.string(), feitaEm: z.iso.datetime().nullable() })),
  })),
});
export type AulasDaIgreja = z.infer<typeof AulasDaIgreja>;

/**
 * As aulas que o repertório de um culto pede de quem está na escala, para a liderança indicar.
 * Não olha o progresso de ninguém: `situacao` fala só do que a liderança já indicou.
 */
export const AulasDoCulto = z.object({
  itens: z.array(z.object({
    aulaId: z.string(), titulo: z.string(), instrumento: InstrumentoEnsino, minutos: z.number().int(),
    musicas: z.array(z.object({ titulo: z.string(), motivo: z.string() })).min(1),
    pessoas: z.array(z.object({ membroId: z.uuid(), nome: z.string(), situacao: z.enum(['indicada', 'feita']).nullable() })).min(1),
  })),
  /** Músicas sem cifra que dê para ler no tom do culto: delas só se sabe o compasso, o andamento e o tom. */
  semCifra: z.array(z.string()),
});
export type AulasDoCulto = z.infer<typeof AulasDoCulto>;
