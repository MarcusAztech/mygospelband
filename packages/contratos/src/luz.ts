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

// ---------- Contas usadas pela prévia do app e pelo programa de luz da igreja ----------

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Luz geral: a que ilumina todo mundo, para avisos e imprevistos. */
export const LUZ_GERAL: CenaLuz = { cores: ['branco_quente'], intensidade: 100, movimento: 'parado', transicaoSegundos: 1 };

/** A partir daqui a música é tratada como rápida. */
const RAPIDA = 100;

/** Ponto de partida pela parte e pelo andamento. A pessoa ajusta como quiser. */
export function cenaSugerida(parte: string, bpm: number | null): CenaLuz {
  const p = simples(parte);
  const rapida = (bpm ?? 0) >= RAPIDA;
  // "Pré-refrão" vem antes de "Refrão" porque um contém o outro.
  if (p.includes('pre-refrao') || p.includes('pre refrao')) return { cores: rapida ? ['rosa', 'roxo'] : ['roxo'], intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('refrao')) return { cores: rapida ? ['laranja', 'rosa'] : ['ambar', 'branco'], intensidade: 90, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: rapida ? 0 : 1 };
  if (p.includes('intro')) return { cores: rapida ? ['ciano', 'azul'] : ['azul'], intensidade: rapida ? 50 : 30, movimento: 'parado', transicaoSegundos: 4 };
  if (p.includes('ponte')) return { cores: rapida ? ['ciano', 'verde'] : ['roxo', 'azul'], intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('instrumental')) return { cores: ['ciano', 'roxo'], intensidade: 70, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: 1 };
  if (p.includes('ministracao')) return { cores: ['azul'], intensidade: 30, movimento: 'respirar', transicaoSegundos: 6 };
  if (p.includes('final')) return { cores: ['branco_quente'], intensidade: 30, movimento: 'parado', transicaoSegundos: 6 };
  return { cores: rapida ? ['azul', 'ciano'] : ['azul', 'ambar'], intensidade: 50, movimento: 'parado', transicaoSegundos: 2 };
}

/** A cena escolhida pela igreja ou, sem ela, a sugerida. */
export const cenaDaParte = (p: { parte: string; vezes?: number; cena?: CenaLuz | undefined }, bpm: number | null): CenaLuz => p.cena ?? cenaSugerida(p.parte, bpm);

/** Duração de uma piscada, em ms. Dobra o tempo da música até ficar em no máximo 2 piscadas por segundo (segurança para fotossensíveis). */
export function msDoPulso(bpm: number | null): number {
  let ms = 60_000 / (bpm ?? 72);
  while (ms < 500) ms *= 2;
  return ms;
}
