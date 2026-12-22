import type { PecaBateria } from '@mgb/contratos';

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

/** Toca uma nota (seno suave) por `segundos`, começando em `quando` (relógio do AudioContext). Devolve como parar antes. */
export function tocarNota(midi: number, segundos = 1, quando?: number, volume = 0.25): () => void {
  const ctx = audio();
  if (!ctx) return () => {};
  const t = quando ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = frequenciaDe(midi);
  ganho.gain.setValueAtTime(0, t);
  ganho.gain.linearRampToValueAtTime(volume, t + 0.03);
  ganho.gain.setValueAtTime(volume, t + segundos - 0.08);
  ganho.gain.linearRampToValueAtTime(0, t + segundos);
  osc.connect(ganho).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + segundos + 0.02);
  return () => osc.stop();
}

/** Acordes em horários contados a partir de agora. Devolve como parar tudo, ou nulo se o aparelho não tem som. */
export function tocarAcordes(sons: { notas: number[]; em: number; dura: number }[]): (() => void) | null {
  const ctx = audio();
  if (!ctx) return null;
  const inicio = ctx.currentTime + 0.05;
  const paradas = sons.flatMap((s) => s.notas.map((n) => tocarNota(n, s.dura, inicio + s.em, 0.6 / s.notas.length)));
  return () => paradas.forEach((parar) => parar());
}

/** Notas soltas, cada uma com o seu volume. Devolve como parar tudo, ou nulo se o aparelho não tem som. */
export function tocarSons(sons: { nota: number; em: number; dura: number; volume?: number }[]): (() => void) | null {
  const ctx = audio();
  if (!ctx) return null;
  const inicio = ctx.currentTime + 0.05;
  const paradas = sons.map((s) => tocarNota(s.nota, s.dura, inicio + s.em, s.volume));
  return () => paradas.forEach((parar) => parar());
}

/** Clique curto; `forte` marca o primeiro tempo. `saida`: por onde ele sai, quando não é direto na caixa de som. */
export function clique(quando: number, forte = false, saida?: AudioNode) {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.frequency.value = forte ? 1600 : 1000;
  ganho.gain.setValueAtTime(0.4, quando);
  ganho.gain.exponentialRampToValueAtTime(0.001, quando + 0.05);
  osc.connect(ganho).connect(saida ?? ctx.destination);
  osc.start(quando);
  osc.stop(quando + 0.06);
}

/** Som curto de cada peça: na hora, para a bateria da tela, ou em `quando`. Devolve como parar antes. */
export function tocarPeca(peca: PecaBateria, quando?: number, volume = 1): () => void {
  const ctx = audio();
  if (!ctx) return () => {};
  const t = quando ?? ctx.currentTime;
  const ganho = ctx.createGain();
  ganho.connect(ctx.destination);
  const dura = { bumbo: 0.25, caixa: 0.18, chimbal: 0.06, prato: 0.9 }[peca];
  ganho.gain.setValueAtTime((peca === 'bumbo' ? 0.8 : 0.3) * volume, t);
  ganho.gain.exponentialRampToValueAtTime(0.001, t + dura);
  if (peca === 'bumbo') {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    osc.connect(ganho);
    osc.start(t);
    osc.stop(t + dura);
    return () => osc.stop();
  }
  const ruido = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dura), ctx.sampleRate);
  const dados = ruido.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  const fonte = ctx.createBufferSource();
  fonte.buffer = ruido;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'highpass';
  filtro.frequency.value = peca === 'caixa' ? 900 : 6000;
  fonte.connect(filtro).connect(ganho);
  fonte.start(t);
  return () => fonte.stop();
}
