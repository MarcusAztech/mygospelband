import { useEffect, useRef, useSyncExternalStore } from 'react';
import { audio, frequenciaDe } from '@/lib/ensino/som';
import { mesmoFundo, notasDoFundo, VOLUMES } from './notas-do-fundo';

/*
 * Fundo contínuo (pad) feito pelo app. Vive fora das telas: virar a música no repertório não pode cortar o som
 * no meio da oração. Só para quando a pessoa pede ou quando sai da última tela que mostra o botão de parar.
 */

const ENTRADA = 3;
const SAIDA = 4;
/** Quando o tom sobe no meio da música, a banda já está no novo: os dois juntos por muito tempo soam errado. */
const TROCA_NA_MUSICA = 0.8;
const DESAFINO = 5;

interface Estado { tom: string | null; volume: number }
let estado: Estado = { tom: null, volume: 2 };
let geral: GainNode | null = null;
let camada: { ganho: GainNode; osciladores: OscillatorNode[] } | null = null;
let telas = 0;
const ouvintes = new Set<() => void>();

function mudar(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  ouvintes.forEach((avisar) => avisar());
}

/** Vai de onde está até o valor. Interromper uma subida no meio não pode dar estalo. */
function levar(ganho: AudioParam, valor: number, agora: number, segundos: number) {
  const de = ganho.value;
  ganho.cancelScheduledValues(agora);
  ganho.setValueAtTime(de, agora);
  ganho.linearRampToValueAtTime(valor, agora + segundos);
}

function apagar(ctx: AudioContext, saida = SAIDA) {
  if (!camada) return;
  const { ganho, osciladores } = camada;
  levar(ganho.gain, 0, ctx.currentTime, saida);
  osciladores.forEach((o) => o.stop(ctx.currentTime + saida + 0.1));
  camada = null;
}

/** Liga no tom, ou passa do tom em que está para este, um sumindo enquanto o outro entra. */
export function tocarFundo(tom: string, naMusica = false): void {
  const notas = notasDoFundo(tom);
  const ctx = notas && audio();
  if (!ctx) return;
  if (camada && mesmoFundo(estado.tom, tom)) { mudar({ tom }); return; }
  if (!geral) {
    geral = ctx.createGain();
    geral.gain.value = VOLUMES[estado.volume]!;
    geral.connect(ctx.destination);
  }
  apagar(ctx, naMusica ? TROCA_NA_MUSICA : SAIDA);
  const ganho = ctx.createGain();
  ganho.gain.setValueAtTime(0, ctx.currentTime);
  ganho.gain.linearRampToValueAtTime(1, ctx.currentTime + (naMusica ? TROCA_NA_MUSICA : ENTRADA));
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 1100;
  filtro.connect(ganho);
  ganho.connect(geral);
  // Dois osciladores quase iguais por nota: a diferença faz o som se mexer devagar, em vez de parecer um apito.
  const osciladores = notas.flatMap((nota, i) => [-DESAFINO, DESAFINO].map((cents) => {
    const osc = ctx.createOscillator();
    const nivel = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = frequenciaDe(nota);
    osc.detune.value = cents;
    // As mais agudas entram mais baixo, para não cobrir a voz.
    nivel.gain.value = 0.13 / (1 + i * 0.5);
    osc.connect(nivel);
    nivel.connect(filtro);
    osc.start();
    return osc;
  }));
  camada = { ganho, osciladores };
  mudar({ tom });
}

export function pararFundo(): void {
  if (!estado.tom) return;
  const ctx = audio();
  if (ctx) apagar(ctx);
  mudar({ tom: null });
}

export function mudarVolume(passo: 1 | -1): void {
  const volume = Math.max(0, Math.min(VOLUMES.length - 1, estado.volume + passo));
  const ctx = geral && audio();
  if (geral && ctx) levar(geral.gain, VOLUMES[volume]!, ctx.currentTime, 0.4);
  mudar({ volume });
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
export const useFundo = (): Estado => useSyncExternalStore(ouvir, () => estado, () => estado);

/** A tela tem o botão de parar. Trocar de música refaz a tela: espera um pouco antes de concluir que a pessoa saiu. */
export function useTelaComFundo(): void {
  useEffect(() => {
    telas += 1;
    return () => {
      telas -= 1;
      setTimeout(() => { if (telas === 0) pararFundo(); }, 500);
    };
  }, []);
}

/**
 * O tom subiu no meio da música, com a banda sincronizada: o fundo vai junto. Só vale para quem já estava com ele
 * no tom desta música; entre uma música e outra, continua sendo a pessoa quem decide. `tomAgora` nulo = a banda parou.
 */
export function useFundoSegueATroca(musica: string, tomAgora: string | null): void {
  const antes = useRef<{ musica: string; tom: string } | null>(null);
  useEffect(() => {
    if (!tomAgora) return;
    const a = antes.current;
    if (a?.musica === musica && a.tom !== tomAgora && mesmoFundo(estado.tom, a.tom)) tocarFundo(tomAgora, true);
    antes.current = { musica, tom: tomAgora };
  }, [musica, tomAgora]);
}
