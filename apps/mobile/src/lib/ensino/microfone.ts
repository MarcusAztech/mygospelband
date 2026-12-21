import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from './som';

/*
 * Afinador pelo microfone (navegador). Detecta a altura por autocorrelação, sem serviço externo:
 * o áudio não sai do aparelho.
 */

/** Frequência fundamental de um trecho de áudio, ou null se for silêncio/ruído. */
export function detectarFrequencia(buf: Float32Array, taxa: number): number | null {
  let rms = 0;
  for (const v of buf) rms += v * v;
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.01) return null;
  // Voz humana: ~70 Hz a ~1100 Hz.
  const minLag = Math.floor(taxa / 1100);
  const maxLag = Math.min(Math.floor(taxa / 70), buf.length - 1);
  let melhorLag = -1;
  let melhor = 0;
  const corr = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let soma = 0;
    for (let i = 0; i + lag < buf.length; i++) soma += buf[i]! * buf[i + lag]!;
    corr[lag] = soma;
  }
  // Primeiro pico forte depois que a correlação cai (evita pegar a oitava de baixo).
  let caiu = false;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (!caiu && corr[lag]! < corr[minLag]! * 0.5) caiu = true;
    if (caiu && corr[lag]! > melhor && corr[lag]! >= corr[lag - 1]! && corr[lag]! >= corr[lag + 1]!) {
      melhor = corr[lag]!;
      melhorLag = lag;
    }
  }
  if (melhorLag < 0 || melhor < corr[0 + minLag]! * 0.3) return null;
  // Interpolação parabólica para precisão abaixo de uma amostra.
  const a = corr[melhorLag - 1]!, b = corr[melhorLag]!, c = corr[melhorLag + 1]!;
  const ajuste = (a - c) / (2 * (a - 2 * b + c) || 1);
  return taxa / (melhorLag + ajuste);
}

export function useMicrofone() {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [frequencia, setFrequencia] = useState<number | null>(null);
  const parar = useRef<(() => void) | null>(null);
  const ouvinte = useRef<((f: number | null) => void) | null>(null);

  const ligar = useCallback(async () => {
    const ctx = audio();
    if (!ctx || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErro('Este aparelho não deixa o app usar o microfone pelo navegador.');
      return false;
    }
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const fonte = ctx.createMediaStreamSource(fluxo);
      const analisador = ctx.createAnalyser();
      analisador.fftSize = 2048;
      fonte.connect(analisador);
      const buf = new Float32Array(analisador.fftSize);
      let quadro = 0;
      const ler = () => {
        analisador.getFloatTimeDomainData(buf);
        const f = detectarFrequencia(buf, ctx.sampleRate);
        setFrequencia(f);
        ouvinte.current?.(f);
        quadro = requestAnimationFrame(ler);
      };
      ler();
      parar.current = () => { cancelAnimationFrame(quadro); fluxo.getTracks().forEach((t) => t.stop()); fonte.disconnect(); };
      setLigado(true);
      setErro(null);
      return true;
    } catch {
      setErro('O microfone não foi liberado. Toque no cadeado do navegador e permita o microfone.');
      return false;
    }
  }, []);

  useEffect(() => () => parar.current?.(), []);

  /** Recebe cada leitura (cerca de 60 por segundo) enquanto estiver ligado. */
  const ouvir = useCallback((f: ((freq: number | null) => void) | null) => { ouvinte.current = f; }, []);

  return { ligado, erro, frequencia, ligar, ouvir };
}
