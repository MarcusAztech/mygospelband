import type { SomDaBatida } from './batidas';
import { audio, tocarNota, tocarPeca } from './som';

/** Quanto o som espera para começar, em segundos. */
export const ANTES_DA_BATIDA = 0.1;

/** Toca e avisa quando acaba. Devolve como parar antes, ou nulo se o aparelho não tem som. */
export function tocarBatida(sons: SomDaBatida[], aoAcabar: () => void): (() => void) | null {
  const ctx = audio();
  if (!ctx) return null;
  const inicio = ctx.currentTime + ANTES_DA_BATIDA;
  const paradas = sons.map((s) => ('peca' in s ? tocarPeca(s.peca, inicio + s.em, s.volume) : tocarNota(s.nota, s.dura, inicio + s.em, s.volume)));
  const fim = setTimeout(aoAcabar, (Math.max(...sons.map((s) => s.em)) + 1) * 1000);
  return () => { clearTimeout(fim); paradas.forEach((p) => p()); };
}
