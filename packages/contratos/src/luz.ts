import { z } from 'zod';

/**
 * Luz do palco por parte da música. A cena fala em cor e intensidade, nunca em canal de aparelho:
 * assim a mesma música serve para qualquer igreja, e um programa local traduz para o equipamento dela.
 */

/** Cores que fita LED e refletor RGB comuns reproduzem bem. */
export const CORES_LUZ = {
  branco_quente: '#FFD9A0', branco: '#F4F7FF', ambar: '#FFB020', laranja: '#FF6A1F', vermelho: '#F0283C',
  rosa: '#FF4FA3', roxo: '#8A3FFC', azul: '#2F6BFF', ciano: '#22D3EE', verde: '#2FCB6E',
} as const;
export const CorLuz = z.enum(Object.keys(CORES_LUZ) as [keyof typeof CORES_LUZ, ...(keyof typeof CORES_LUZ)[]]);
export type CorLuz = z.infer<typeof CorLuz>;

/** Parado; respirar (sobe e desce devagar); pulsar (no tempo da música, sempre abaixo de 3 piscadas por segundo). */
export const MovimentoLuz = z.enum(['parado', 'respirar', 'pulsar']);
export type MovimentoLuz = z.infer<typeof MovimentoLuz>;

export const CenaLuz = z.object({
  /** Uma cor, ou duas alternadas entre os refletores. */
  cores: z.array(CorLuz).min(1).max(2),
  /** De 0 (apagado) a 100 (tudo aceso). */
  intensidade: z.number().int().min(0).max(100),
  movimento: MovimentoLuz.default('parado'),
  /** Tempo da troca a partir da cena anterior. 0 = na hora. */
  transicaoSegundos: z.number().int().min(0).max(20).default(2),
});
export type CenaLuz = z.infer<typeof CenaLuz>;
