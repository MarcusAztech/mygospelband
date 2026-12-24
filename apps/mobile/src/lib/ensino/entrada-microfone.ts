import { tr } from '@/lib/idioma';
import { audio } from './som';

export type AoQuadro = (buf: Float32Array, taxa: number, t: number) => void;
export type Entrada = { parar: () => void } | { erro: string };

/** O microfone pelo navegador, sem filtros de voz. No app do celular vale entrada-microfone.native.ts. */
export async function abrirEntrada(tamanho: number, aoQuadro: AoQuadro): Promise<Entrada> {
  const ctx = audio();
  if (!ctx || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { erro: tr('Este aparelho não deixa o app usar o microfone pelo navegador.') };
  }
  try {
    const fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const fonte = ctx.createMediaStreamSource(fluxo);
    const analisador = ctx.createAnalyser();
    analisador.fftSize = tamanho;
    fonte.connect(analisador);
    const buf = new Float32Array(tamanho);
    let quadro = 0;
    const ler = () => {
      analisador.getFloatTimeDomainData(buf);
      aoQuadro(buf, ctx.sampleRate, performance.now());
      quadro = requestAnimationFrame(ler);
    };
    ler();
    return { parar: () => { cancelAnimationFrame(quadro); fluxo.getTracks().forEach((t) => t.stop()); fonte.disconnect(); } };
  } catch {
    return { erro: tr('O microfone não foi liberado. Toque no cadeado do navegador e permita o microfone.') };
  }
}
