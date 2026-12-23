import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Quem pede "reduzir movimento" no aparelho não vê nada andando: o app inteiro pergunta aqui.
 * No navegador a resposta é imediata, então a primeira tela já nasce parada.
 */
const naWeb = Platform.OS === 'web';
const consulta = naWeb && typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let menos = consulta?.matches ?? false;
const ouvintes = new Set<() => void>();
const mudar = (v: boolean) => { if (v !== menos) { menos = v; ouvintes.forEach((f) => f()); } };

if (consulta) consulta.addEventListener?.('change', (e) => mudar(e.matches));
else if (!naWeb) {
  void AccessibilityInfo.isReduceMotionEnabled().then(mudar).catch(() => {});
  AccessibilityInfo.addEventListener('reduceMotionChanged', mudar);
}

export const menosMovimento = () => menos;
export const useMenosMovimento = () => useSyncExternalStore(
  (f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, menosMovimento, () => false);
