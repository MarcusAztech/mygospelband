/*
 * Som no navegador (Web Audio): clique do metrônomo e nota de referência para o canto.
 * No app nativo ainda não há som; as telas avisam e seguem sem ele.
 */

type Ctx = AudioContext;
let contexto: Ctx | null = null;

export function audio(): Ctx | null {
  if (typeof window === 'undefined') return null;
  const Classe = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Classe) return null;
  contexto ??= new Classe();
  if (contexto.state === 'suspended') void contexto.resume();
  return contexto;
}

export const frequenciaDe = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Toca uma nota (seno suave) por `segundos`, começando em `quando` (relógio do AudioContext). */
export function tocarNota(midi: number, segundos = 1, quando?: number) {
  const ctx = audio();
  if (!ctx) return;
  const t = quando ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = frequenciaDe(midi);
  ganho.gain.setValueAtTime(0, t);
  ganho.gain.linearRampToValueAtTime(0.25, t + 0.03);
  ganho.gain.setValueAtTime(0.25, t + segundos - 0.08);
  ganho.gain.linearRampToValueAtTime(0, t + segundos);
  osc.connect(ganho).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + segundos + 0.02);
}

/** Clique curto; `forte` marca o primeiro tempo. */
export function clique(quando: number, forte = false) {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.frequency.value = forte ? 1600 : 1000;
  ganho.gain.setValueAtTime(0.4, quando);
  ganho.gain.exponentialRampToValueAtTime(0.001, quando + 0.05);
  osc.connect(ganho).connect(ctx.destination);
  osc.start(quando);
  osc.stop(quando + 0.06);
}
