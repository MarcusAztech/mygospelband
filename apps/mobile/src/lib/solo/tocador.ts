import type { Solo } from '@mgb/contratos';
import { audio } from '../ensino/som';
import { duracaoDoSolo, sintetizarBase, sintetizarNota, sintetizarSolo } from './sintese';
import { type Ajustes, curvaDaValvula, ganhoDaDistorcao, volumeDepois } from './timbre';

/*
 * Toca o solo no navegador: o som vem pronto da síntese e passa pelos pedais, que mudam na hora.
 * No app do celular vale tocador.native.ts, mais simples: lá a síntese demoraria demais.
 */

export interface Trecho { de: number; ate: number; repetir: boolean }
export interface Tocador {
  /** Se o aparelho tem timbre, eco e base para ajustar. */
  comTimbre: boolean;
  /** Pulsos por minuto vezes a velocidade. Resolve falso se não há som. */
  tocar(trecho: Trecho, velocidade: number, aoFim: () => void): Promise<boolean>;
  parar(): void;
  /** Em que pulso o solo está, ou nulo se parado. */
  onde(): number | null;
  ajustar(a: Ajustes): void;
  nota(midi: number): void;
  fechar(): void;
}

const TAXA = 44_100;
const COMECO_S = 0.08;
const ECO_S = 0.36;

function sala(ctx: AudioContext): AudioBuffer {
  const dura = 1.6, n = Math.round(ctx.sampleRate * dura);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const dados = buf.getChannelData(c);
    let baixo = 0;
    for (let i = 0; i < n; i++) { baixo += 0.35 * (Math.random() * 2 - 1 - baixo); dados[i] = baixo * Math.exp((-5.5 * i) / n); }
  }
  return buf;
}

function filtro(ctx: AudioContext, tipo: BiquadFilterType, hz: number, ganho = 0) {
  const f = ctx.createBiquadFilter();
  f.type = tipo;
  f.frequency.value = hz;
  f.gain.value = ganho;
  return f;
}

/** Guitarra -> válvula -> caixa -> eco e sala. A base vai direto para a saída. */
function montarPedais(ctx: AudioContext) {
  const entrada = ctx.createGain(), depois = ctx.createGain(), base = ctx.createGain(), saida = ctx.createGain(), limite = ctx.createDynamicsCompressor();
  saida.gain.value = 0.5;
  // Só segura os picos; o ajuste de fábrica do navegador achataria o solo inteiro.
  limite.threshold.value = -10;
  limite.ratio.value = 4;
  limite.knee.value = 8;
  const valvula = ctx.createWaveShaper();
  valvula.curve = curvaDaValvula();
  valvula.oversample = '4x';
  // Tira o grave antes de distorcer, para não embolar, e fecha o agudo depois, como o alto-falante.
  const corrente: AudioNode[] = [filtro(ctx, 'highpass', 110), entrada, valvula, filtro(ctx, 'highpass', 80), filtro(ctx, 'peaking', 900, 3.5), filtro(ctx, 'lowpass', 5200), filtro(ctx, 'lowpass', 6800), depois];
  corrente.reduce((a, b) => a.connect(b));
  depois.connect(saida);
  const eco = ctx.createGain(), atraso = ctx.createDelay(1), volta = ctx.createGain();
  atraso.delayTime.value = ECO_S;
  volta.gain.value = 0.32;
  depois.connect(eco).connect(atraso).connect(saida);
  atraso.connect(volta).connect(atraso);
  const ambiente = ctx.createGain(), eco2 = ctx.createConvolver();
  eco2.buffer = sala(ctx);
  depois.connect(ambiente).connect(eco2).connect(saida);
  base.connect(saida);
  saida.connect(limite).connect(ctx.destination);
  return {
    guitarra: corrente[0]!, base,
    ajustar(a: Ajustes) {
      const ganho = ganhoDaDistorcao(a.distorcao);
      const mudar = (p: AudioParam, v: number) => p.setTargetAtTime(v, ctx.currentTime, 0.02);
      mudar(entrada.gain, ganho);
      mudar(depois.gain, volumeDepois(a.distorcao));
      mudar(eco.gain, a.eco * 0.6);
      mudar(ambiente.gain, a.sala * 0.9);
      mudar(base.gain, a.base * 1.5);
    },
    desligar: () => limite.disconnect(),
  };
}

export function criarTocador(solo: Solo, inicial: Ajustes): Tocador {
  let pedais: ReturnType<typeof montarPedais> | null = null;
  let ajustes = inicial;
  const prontos = new Map<number, { solo: AudioBuffer; base: AudioBuffer }>();
  let tocando: { fontes: AudioBufferSourceNode[]; inicio: number; trecho: Trecho; porPulso: number } | null = null;
  let pedido = 0;

  const preparar = () => {
    const ctx = audio();
    if (ctx && !pedais) { pedais = montarPedais(ctx); pedais.ajustar(ajustes); }
    return ctx;
  };
  const guardar = (ctx: AudioContext, som: Float32Array) => {
    const buf = ctx.createBuffer(1, som.length, TAXA);
    buf.getChannelData(0).set(som);
    return buf;
  };
  const parar = () => {
    pedido++;
    for (const f of tocando?.fontes ?? []) { f.onended = null; f.stop(); }
    tocando = null;
  };

  return {
    comTimbre: true,
    async tocar(trecho, velocidade, aoFim) {
      parar();
      const meu = pedido;
      const ctx = preparar();
      if (!ctx || !pedais) return false;
      const porPulso = 60 / (solo.pulsosPorMinuto * velocidade);
      let sons = prontos.get(velocidade);
      if (!sons) {
        // Dá um respiro para a tela mostrar que está preparando: a conta segura o navegador por um instante.
        await new Promise((r) => setTimeout(r, 30));
        sons = { solo: guardar(ctx, sintetizarSolo(solo, porPulso, TAXA)), base: guardar(ctx, sintetizarBase(solo, porPulso, TAXA)) };
        prontos.set(velocidade, sons);
        if (meu !== pedido) return true; // parou ou pediu outro enquanto preparava
      }
      const inicio = ctx.currentTime + COMECO_S;
      const de = trecho.de * porPulso, ate = trecho.ate * porPulso;
      const inteiro = ate >= duracaoDoSolo(solo, porPulso) - 0.01;
      const fontes = ([[sons.solo, pedais.guitarra], [sons.base, pedais.base]] as const).map(([buffer, saida]) => {
        const f = ctx.createBufferSource();
        f.buffer = buffer;
        f.connect(saida);
        if (trecho.repetir) { f.loop = true; f.loopStart = de; f.loopEnd = ate; f.start(inicio, de); }
        else if (inteiro) f.start(inicio, de);
        else f.start(inicio, de, ate - de);
        return f;
      });
      fontes[0]!.onended = () => { if (meu === pedido) { tocando = null; aoFim(); } };
      tocando = { fontes, inicio, trecho, porPulso };
      return true;
    },
    parar,
    onde() {
      const ctx = audio();
      if (!tocando || !ctx) return null;
      const { inicio, trecho: { de, ate, repetir }, porPulso } = tocando;
      // O que se ouve agora saiu da conta um pouco antes: a mão espera o som chegar na caixa.
      const pulsos = Math.max(0, ctx.currentTime - (ctx.outputLatency || 0) - inicio) / porPulso;
      return repetir ? de + (pulsos % (ate - de)) : Math.min(de + pulsos, ate);
    },
    ajustar(a) { ajustes = a; pedais?.ajustar(a); },
    nota(midi) {
      const ctx = preparar();
      if (!ctx || !pedais) return;
      const f = ctx.createBufferSource();
      f.buffer = guardar(ctx, sintetizarNota(midi, TAXA));
      f.connect(pedais.guitarra);
      f.start();
    },
    fechar() { parar(); pedais?.desligar(); pedais = null; },
  };
}
