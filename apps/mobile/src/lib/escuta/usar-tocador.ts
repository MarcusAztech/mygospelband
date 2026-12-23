import { useCallback, useEffect, useRef, useState } from 'react';
import { ondeVoltar, type Trecho } from './contas';

/** Dois cartões da mesma tela tocam a gravação: quem começa cala o outro. */
let tocandoAgora: HTMLAudioElement | null = null;

/**
 * Toca a gravação ou uma das faixas dela, sem perder o lugar ao trocar. Em outro tom, um segundo do arquivo são `razao`
 * segundos da música (outro-tom.ts): por fora daqui, todo tempo é o da música.
 */
export function useTocador(som: Blob | null, razao = 1) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const escala = useRef(razao);
  const parar = useRef<number | null>(null);
  const [agora, setAgora] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [erro, setErro] = useState(false);
  const [volta, setVolta] = useState<Trecho | null>(null);
  /** Quantas vezes a parte que está repetindo já voltou ao começo. */
  const [voltas, setVoltas] = useState(0);
  const [velocidade, setVelocidade] = useState(1);
  const repetindo = useRef<Trecho | null>(null);

  useEffect(() => {
    if (!som) return;
    const a = audio.current ??= new Audio();
    const url = URL.createObjectURL(som);
    const { paused } = a;
    const lugar = a.currentTime * escala.current;
    escala.current = razao;
    const agoraNaMusica = () => a.currentTime * razao;
    a.src = url;
    a.currentTime = lugar / razao;
    if (!paused) a.play().catch(() => setTocando(false));
    const mudou = () => {
      setTocando(!a.paused);
      if (a.paused || tocandoAgora === a) return;
      tocandoAgora?.pause();
      tocandoAgora = a;
    };
    const acabou = () => {
      if (!repetindo.current) return;
      a.currentTime = repetindo.current.de / razao;
      setVoltas((v) => v + 1);
      a.play().catch(() => setTocando(false));
    };
    const falhou = () => setErro(true);
    setErro(false);
    for (const e of ['play', 'pause', 'ended']) a.addEventListener(e, mudou);
    a.addEventListener('ended', acabou);
    a.addEventListener('error', falhou);
    const marcar = () => setAgora(agoraNaMusica());
    a.addEventListener('seeked', marcar);
    const relogio = setInterval(() => {
      if (a.paused) return;
      marcar();
      if (parar.current !== null && agoraNaMusica() >= parar.current) { parar.current = null; a.pause(); return; }
      const de = ondeVoltar(agoraNaMusica(), repetindo.current);
      if (de !== null) { a.currentTime = de / razao; setVoltas((v) => v + 1); }
    }, 80);
    return () => {
      clearInterval(relogio);
      for (const e of ['play', 'pause', 'ended']) a.removeEventListener(e, mudou);
      a.removeEventListener('ended', acabou);
      a.removeEventListener('error', falhou);
      a.removeEventListener('seeked', marcar);
      URL.revokeObjectURL(url);
    };
  }, [som, razao]);
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    // Trocar de faixa volta para a velocidade padrão, então ela muda junto. O tom fica o mesmo.
    a.preservesPitch = true;
    a.defaultPlaybackRate = velocidade / razao;
    a.playbackRate = velocidade / razao;
  }, [velocidade, som, razao]);

  const repetir = useCallback((trecho: Trecho | null) => { repetindo.current = trecho; setVolta(trecho); setVoltas(0); }, []);
  /** Com `ate`, para sozinho ali. Sair da parte que está repetindo desliga a repetição. */
  const ir = useCallback((de: number, ate: number | null = null, tocar = true) => {
    const a = audio.current;
    if (!a) return;
    const v = repetindo.current;
    if (v && (ate !== null || de < v.de || de >= v.ate)) repetir(null);
    a.currentTime = de / escala.current;
    parar.current = ate;
    if (tocar) a.play().catch(() => setErro(true));
  }, [repetir]);
  const alternar = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    parar.current = null;
    if (a.paused) a.play().catch(() => setErro(true)); else a.pause();
  }, []);
  const pausar = useCallback(() => audio.current?.pause(), []);
  return { agora, tocando, erro, ir, alternar, parar: pausar, volta, voltas, repetir, velocidade, setVelocidade };
}
export type Tocador = ReturnType<typeof useTocador>;
