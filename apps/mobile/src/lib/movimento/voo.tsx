import { useCallback, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { menosMovimento } from './menos';

/**
 * Liga uma tela à outra: o que a pessoa tocou "voa" até o lugar dele na tela que abre.
 * Usa a View Transitions API do navegador. Onde ela não existe (e no app nativo), a tela abre do jeito de sempre.
 */
type ComTransicao = Document & { startViewTransition?: (f: () => Promise<void>) => { finished: Promise<void>; ready: Promise<void> } };
/** O elemento por trás de uma `View`. */
export type Caixa = ComponentRef<typeof View>;
type Elemento = { style: { viewTransitionName?: string } };

const NOME = 'mgb-voo';
/** A tela antiga fica parada enquanto a nova não chega: passou disto, segue sem o voo. */
const PACIENCIA_MS = 280;
let voando: { chave: string; pousar: (e: Elemento) => void } | null = null;

export function voar(chave: string, saida: unknown, navegar: () => void) {
  const doc = Platform.OS === 'web' ? (document as ComTransicao) : null;
  const de = saida as Elemento | null;
  if (!doc?.startViewTransition || !de?.style || menosMovimento() || voando) { navegar(); return; }
  de.style.viewTransitionName = NOME;
  let chegou: Elemento | null = null;
  const limpar = () => { de.style.viewTransitionName = ''; if (chegou) chegou.style.viewTransitionName = ''; voando = null; };
  const t = doc.startViewTransition(() => new Promise<void>((pronto) => {
    // A tela de trás continua montada: o nome só pode existir em um lugar.
    de.style.viewTransitionName = '';
    const fim = setTimeout(() => { voando = null; pronto(); }, PACIENCIA_MS);
    voando = { chave, pousar: (e) => { voando = null; chegou = e; e.style.viewTransitionName = NOME; clearTimeout(fim); setTimeout(pronto, 0); } };
    navegar();
  }));
  t.ready.catch(() => {});
  t.finished.then(limpar, limpar);
}

/** De onde sai o voo: ponha `ref` no que vai voar e chame `ir` ao tocar. */
export function useVoo(chave: string) {
  const ref = useRef<Caixa>(null);
  const ir = useCallback((navegar: () => void) => voar(chave, ref.current, navegar), [chave]);
  return { ref, ir };
}

/** Onde o voo termina, na tela que abre. */
export function Pouso({ chave, children, style }: { chave: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const aoMontar = useCallback((e: Caixa | null) => {
    if (e && voando?.chave === chave) voando.pousar(e as unknown as Elemento);
  }, [chave]);
  return <View ref={aoMontar} style={style}>{children}</View>;
}

/** `useVoo` para listas, em que cada linha tem a sua chave. */
export function ComVoo({ chave, children }: { chave: string; children: (voo: ReturnType<typeof useVoo>) => ReactNode }) {
  return children(useVoo(chave));
}
