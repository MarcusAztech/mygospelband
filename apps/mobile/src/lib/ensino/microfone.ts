import { useCallback, useEffect, useRef, useState } from 'react';
import { somDoExercicio } from './confianca';
import { audio } from './som';

/*
 * Afinador pelo microfone (navegador). Detecta a altura por autocorrelação, sem serviço externo:
 * o áudio não sai do aparelho.
 */

function volumeDe(buf: Float32Array) {
  let soma = 0;
  for (const v of buf) soma += v * v;
  return Math.sqrt(soma / buf.length);
}

/** Frequência fundamental de um trecho de áudio, ou null se for silêncio/ruído. O padrão cobre a voz humana. */
export function detectarFrequencia(buf: Float32Array, taxa: number, minHz = 70, maxHz = 1100): number | null {
  if (volumeDe(buf) < 0.01) return null;
  const minLag = Math.floor(taxa / maxHz);
  const maxLag = Math.min(Math.floor(taxa / minHz), buf.length - 1);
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

/**
 * Liga o microfone sem filtros de voz e entrega o trecho mais recente a cada quadro (cerca de 60 por segundo).
 * `tamanho` é o número de amostras do trecho (potência de 2).
 */
export async function abrirMicrofone(tamanho: number, aoQuadro: (buf: Float32Array, taxa: number, t: number) => void):
  Promise<{ parar: () => void } | { erro: string }> {
  const ctx = audio();
  if (!ctx || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { erro: 'Este aparelho não deixa o app usar o microfone pelo navegador.' };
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
      somDoExercicio.quadro(volumeDe(buf));
      aoQuadro(buf, ctx.sampleRate, performance.now());
      quadro = requestAnimationFrame(ler);
    };
    ler();
    return { parar: () => { cancelAnimationFrame(quadro); fluxo.getTracks().forEach((t) => t.stop()); fonte.disconnect(); } };
  } catch {
    return { erro: 'O microfone não foi liberado. Toque no cadeado do navegador e permita o microfone.' };
  }
}

/** Escuta um instrumento: cada quadro vai para `aoQuadro`. Desliga sozinho ao sair da tela. */
export function useEscuta(tamanho: number, aoQuadro: (buf: Float32Array, taxa: number, t: number) => void) {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const ref = useRef(aoQuadro);
  ref.current = aoQuadro;
  const parar = useRef<(() => void) | null>(null);
  const vivo = useRef(true);

  const ligar = useCallback(async () => {
    if (parar.current) return true;
    const r = await abrirMicrofone(tamanho, (buf, taxa, t) => ref.current(buf, taxa, t));
    if ('erro' in r) { setErro(r.erro); return false; }
    if (!vivo.current) { r.parar(); return false; } // saiu da tela enquanto o navegador pedia a permissão
    parar.current = r.parar;
    setLigado(true);
    setErro(null);
    return true;
  }, [tamanho]);

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; parar.current?.(); parar.current = null; };
  }, []);

  return { ligado, erro, ligar };
}

export function useMicrofone() {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [frequencia, setFrequencia] = useState<number | null>(null);
  const parar = useRef<(() => void) | null>(null);
  const ouvinte = useRef<((f: number | null) => void) | null>(null);

  const ligar = useCallback(async () => {
    const r = await abrirMicrofone(2048, (buf, taxa) => {
      const f = detectarFrequencia(buf, taxa);
      setFrequencia(f);
      ouvinte.current?.(f);
    });
    if ('erro' in r) { setErro(r.erro); return false; }
    parar.current = r.parar;
    setLigado(true);
    setErro(null);
    return true;
  }, []);

  useEffect(() => () => parar.current?.(), []);

  /** Recebe cada leitura (cerca de 60 por segundo) enquanto estiver ligado. */
  const ouvir = useCallback((f: ((freq: number | null) => void) | null) => { ouvinte.current = f; }, []);

  return { ligado, erro, frequencia, ligar, ouvir };
}
