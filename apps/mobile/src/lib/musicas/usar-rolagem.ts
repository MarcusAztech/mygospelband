import { type RefObject, useEffect, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { avancar, RITMO_NORMAL, RITMOS, velocidade, virar } from './rolagem';

/** Rola a folha sozinha no tempo da música. Quem mexe com o dedo continua de onde parou. */
export function useRolagem(alvo: RefObject<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>, { duracaoSegundos, musica, guiada }: {
  duracaoSegundos: number | null | undefined; musica: number | undefined;
  /** Alguém comanda pelo telão: quem move a folha é ele. */
  guiada: boolean;
}) {
  const [rolando, setRolando] = useState(false);
  const [ritmo, setRitmo] = useState(RITMO_NORMAL);
  const [medida, setMedida] = useState({ folha: 0, tela: 0 });
  const y = useRef(0);
  const fim = medida.folha - medida.tela;
  const porSegundo = velocidade(fim, duracaoSegundos, ritmo);

  // Outra música começa do topo e parada.
  const [anterior, setAnterior] = useState(musica);
  if (anterior !== musica) { setAnterior(musica); setRolando(false); }
  if (guiada && rolando) setRolando(false);
  useEffect(() => { y.current = 0; }, [musica]);

  useEffect(() => {
    if (!rolando || porSegundo <= 0) return;
    let antes = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      y.current = avancar(y.current, fim, porSegundo, agora - antes);
      antes = agora;
      alvo.current?.scrollTo({ y: y.current, animated: false });
      if (y.current >= fim) setRolando(false);
      else quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [rolando, porSegundo, fim, alvo]);

  return {
    rolando, podeRolar: medida.tela > 0 && fim > 40, ritmo: RITMOS[ritmo]!,
    alternar: () => setRolando((r) => !r),
    /** Vira a folha até `limite`, o fim da cifra. Devolve false quando não há mais o que virar. */
    virar: (para: 'proxima' | 'anterior', limite: number) => {
      // Folha ainda sem medida: espera, em vez de pular a música.
      if (!medida.tela) return true;
      const novo = virar(y.current, Math.min(limite - medida.tela, fim), medida.tela, para);
      if (novo === null) return false;
      y.current = novo;
      alvo.current?.scrollTo({ y: novo, animated: !rolando });
      return true;
    },
    mudarRitmo: (n: number) => setRitmo((r) => Math.max(0, Math.min(RITMOS.length - 1, r + n))),
    propsDaFolha: {
      scrollEventThrottle: 16,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const agora = e.nativeEvent.contentOffset.y;
        // Diferença pequena é o arredondamento da própria rolagem.
        if (Math.abs(agora - y.current) > 3) y.current = agora;
      },
      onLayout: (e: { nativeEvent: { layout: { height: number } } }) => { const tela = e.nativeEvent.layout.height; setMedida((m) => ({ ...m, tela })); },
      onContentSizeChange: (_: number, folha: number) => setMedida((m) => ({ ...m, folha })),
    },
  };
}
