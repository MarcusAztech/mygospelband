import { useCallback, useEffect, useRef, useState } from 'react';

/** Toca a gravação ou uma das faixas dela, sem perder o lugar ao trocar. */
export function useTocador(som: Blob | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const parar = useRef<number | null>(null);
  const [agora, setAgora] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!som) return;
    const a = audio.current ??= new Audio();
    const url = URL.createObjectURL(som);
    const { currentTime, paused } = a;
    a.src = url;
    a.currentTime = currentTime;
    if (!paused) a.play().catch(() => setTocando(false));
    const mudou = () => setTocando(!a.paused);
    const falhou = () => setErro(true);
    setErro(false);
    for (const e of ['play', 'pause', 'ended']) a.addEventListener(e, mudou);
    a.addEventListener('error', falhou);
    const marcar = () => setAgora(a.currentTime);
    a.addEventListener('seeked', marcar);
    const relogio = setInterval(() => {
      if (a.paused) return;
      marcar();
      if (parar.current !== null && a.currentTime >= parar.current) { parar.current = null; a.pause(); }
    }, 80);
    return () => {
      clearInterval(relogio);
      for (const e of ['play', 'pause', 'ended']) a.removeEventListener(e, mudou);
      a.removeEventListener('error', falhou);
      a.removeEventListener('seeked', marcar);
      URL.revokeObjectURL(url);
    };
  }, [som]);
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);

  /** Com `ate`, para sozinho ali. */
  const ir = useCallback((de: number, ate: number | null = null, tocar = true) => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = de;
    parar.current = ate;
    if (tocar) a.play().catch(() => setErro(true));
  }, []);
  const alternar = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    parar.current = null;
    if (a.paused) a.play().catch(() => setErro(true)); else a.pause();
  }, []);
  return { agora, tocando, erro, ir, alternar };
}
export type Tocador = ReturnType<typeof useTocador>;
