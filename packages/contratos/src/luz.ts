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

/** Como duas cores se dividem pelo palco. Com uma cor só, não muda nada. */
export const DesenhoLuz = z.enum(['alternado', 'centro', 'degrade', 'altura']);
export type DesenhoLuz = z.infer<typeof DesenhoLuz>;

export const CenaLuz = z.object({
  /** Uma cor, ou duas divididas entre os refletores conforme o desenho. */
  cores: z.array(CorLuz).min(1).max(2),
  /** Sem ele, as cores se alternam. */
  desenho: DesenhoLuz.optional(),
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
  if (p.includes('pre-refrao') || p.includes('pre refrao')) return { cores: rapida ? ['rosa', 'roxo'] : ['roxo'], desenho: 'degrade', intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('refrao')) return { cores: rapida ? ['laranja', 'rosa'] : ['ambar', 'branco'], intensidade: 90, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: rapida ? 0 : 1 };
  if (p.includes('intro')) return { cores: rapida ? ['ciano', 'azul'] : ['azul'], intensidade: rapida ? 50 : 30, movimento: 'parado', transicaoSegundos: 4 };
  if (p.includes('ponte')) return { cores: rapida ? ['ciano', 'verde'] : ['roxo', 'azul'], desenho: 'degrade', intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('instrumental')) return { cores: ['ciano', 'roxo'], desenho: 'altura', intensidade: 70, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: 1 };
  if (p.includes('ministracao')) return { cores: ['azul'], intensidade: 30, movimento: 'respirar', transicaoSegundos: 6 };
  if (p.includes('final')) return { cores: ['branco_quente'], intensidade: 30, movimento: 'parado', transicaoSegundos: 6 };
  return { cores: rapida ? ['azul', 'ciano'] : ['azul', 'ambar'], desenho: 'centro', intensidade: 50, movimento: 'parado', transicaoSegundos: 2 };
}

/** A cena escolhida pela igreja ou, sem ela, a sugerida. */
export const cenaDaParte = (p: { parte: string; vezes?: number; cena?: CenaLuz | undefined }, bpm: number | null): CenaLuz => p.cena ?? cenaSugerida(p.parte, bpm);

/** Duração de uma piscada, em ms. Dobra o tempo da música até ficar em no máximo 2 piscadas por segundo (segurança para fotossensíveis). */
export function msDoPulso(bpm: number | null): number {
  let ms = 60_000 / (bpm ?? 72);
  while (ms < 500) ms *= 2;
  return ms;
}

// ---------- Luz pela posição no palco ----------

/** Onde a luz aparece na foto: de 0 a 1, da esquerda para a direita e de cima para baixo. */
export const PontoPalco = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
export type PontoPalco = z.infer<typeof PontoPalco>;

const canais = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const misturar = (a: string, b: string, t: number) => {
  const de = canais(a);
  return `#${canais(b).map((v, i) => Math.round(de[i]! + (v - de[i]!) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

/** Estica um eixo para ir de 0 a 1 entre a primeira e a última luz: a foto quase nunca pega só o palco. */
function esticar(valores: number[]): number[] {
  const menor = Math.min(...valores);
  const tamanho = Math.max(...valores) - menor;
  // Diferença pequena é tremida do dedo, não posição.
  return valores.map((v) => (tamanho < 0.05 ? 0.5 : (v - menor) / tamanho));
}

/** Cor (#RRGGBB) de cada ponto de luz. Ponto sem lugar marcado (null) alterna as cores, na ordem em que foi cadastrado. */
export function coresNoPalco(cena: Pick<CenaLuz, 'cores' | 'desenho'>, pontos: (PontoPalco | null)[]): string[] {
  const a = CORES_LUZ[cena.cores[0]!];
  const b = CORES_LUZ[cena.cores[1] ?? cena.cores[0]!];
  const cores: string[] = pontos.map((_, i) => (i % 2 ? b : a));
  const marcados = pontos.flatMap((p, i) => (p ? [{ i, p }] : []));
  if (marcados.length === 0 || a === b) return cores;

  const xs = esticar(marcados.map(({ p }) => p.x));
  const ys = esticar(marcados.map(({ p }) => p.y));
  const daEsquerda = marcados.map((_, k) => k).sort((j, k) => xs[j]! - xs[k]! || ys[j]! - ys[k]!);
  const alternadas: string[] = [];
  daEsquerda.forEach((k, ordem) => { alternadas[k] = ordem % 2 ? b : a; });

  let escolhidas = alternadas;
  if (cena.desenho === 'centro') escolhidas = xs.map((x) => (Math.abs(x - 0.5) <= 0.2 ? b : a));
  if (cena.desenho === 'altura') escolhidas = ys.map((y) => (y > 0.5 ? b : a));
  if (cena.desenho === 'degrade') escolhidas = xs.map((x) => misturar(a, b, x));
  // Luzes todas na mesma altura, ou nenhuma no centro: o desenho não cabe neste palco e uma das cores sumiria.
  if (new Set(escolhidas).size < 2) escolhidas = alternadas;
  marcados.forEach(({ i }, k) => { cores[i] = escolhidas[k]!; });
  return cores;
}

/** Quantos passos a luz dá do centro até as pontas quando respira. */
export const ANEIS = 3;

/** Em qual passo cada ponto entra: 0 no centro. Ponto sem lugar marcado entra junto com o centro. */
export function aneisNoPalco(pontos: (PontoPalco | null)[]): number[] {
  const marcados = pontos.filter((p) => p !== null);
  if (marcados.length === 0) return pontos.map(() => 0);
  const xs = esticar(marcados.map((p) => p.x));
  let k = 0;
  return pontos.map((p) => (p ? Math.min(ANEIS - 1, Math.floor(Math.abs(xs[k++]! - 0.5) * 2 * ANEIS)) : 0));
}
