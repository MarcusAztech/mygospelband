import { limitarBpm } from './ferramentas';

/* Contas de subir a velocidade aos poucos, sem React, para poder testar. */

export type Subida = {
  /** As velocidades, da primeira ao alvo. A última segue até a pessoa parar. */
  degraus: number[];
  /** Quantos compassos em cada velocidade. */
  compassos: number;
  pulsos: number;
};

export function degrausDaSubida(de: number, ate: number, passo: number): number[] {
  const degraus = [de];
  while (degraus.at(-1)! < ate) degraus.push(Math.min(ate, degraus.at(-1)! + passo));
  return degraus;
}

/** Em que segundo começa o degrau. */
const inicioDoDegrau = ({ degraus, compassos, pulsos }: Subida, degrau: number) =>
  degraus.slice(0, degrau).reduce((s, bpm) => s + (compassos * pulsos * 60) / bpm, 0);

export const duracaoDaSubida = (s: Subida) => inicioDoDegrau(s, s.degraus.length - 1);

/** O pulso de número `n`, contado do começo: quando soa e onde está. Compasso conta a partir de 1. */
export function pulsoDaSubida(s: Subida, n: number): { em: number; degrau: number; compasso: number; pulso: number } {
  const porDegrau = s.compassos * s.pulsos;
  const degrau = Math.min(Math.floor(n / porDegrau), s.degraus.length - 1);
  const dentro = n - degrau * porDegrau;
  return {
    em: inicioDoDegrau(s, degrau) + (dentro * 60) / s.degraus[degrau]!,
    degrau, compasso: Math.floor(dentro / s.pulsos) + 1, pulso: dentro % s.pulsos,
  };
}

/** O último pulso que já soou neste instante; -1 antes do primeiro. */
export function pulsoNoInstante(s: Subida, t: number): number {
  if (t < 0) return -1;
  const depois = s.degraus.findIndex((_, i) => inicioDoDegrau(s, i) > t);
  const degrau = (depois === -1 ? s.degraus.length : depois) - 1;
  return degrau * s.compassos * s.pulsos + Math.floor(((t - inicioDoDegrau(s, degrau)) * s.degraus[degrau]!) / 60);
}

/** Perto de 60% do alvo, em múltiplo de cinco: devagar para acertar, sem ser outra música. */
export const comecoSugerido = (alvo: number) => limitarBpm(Math.round((alvo * 0.6) / 5) * 5);
