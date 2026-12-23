import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useMenosMovimento } from './menos';

const naWeb = Platform.OS === 'web';

export type TipoLaco = 'balanco' | 'piscar' | 'flutuar' | 'onda';

/** Duração de uma ida e volta e quantas vezes repete. Nada fica andando para sempre ao lado de um texto (WCAG 2.2.2). */
const RITMO: Record<TipoLaco, { ms: number; vezes: number }> = {
  balanco: { ms: 1200, vezes: 4 },
  piscar: { ms: 2400, vezes: 2 },
  flutuar: { ms: 2400, vezes: 2 },
  onda: { ms: 1500, vezes: 3 },
};

/** Movimento que se repete algumas vezes e para. Troque a `key` para começar de novo. */
export function Laco({ tipo, children, style }: { tipo: TipoLaco; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const menos = useMenosMovimento();
  // Em repouso, a pálpebra fica aberta e a onda, invisível.
  const parado = tipo === 'piscar' || tipo === 'onda' ? { opacity: 0 } : null;
  if (menos) return <View pointerEvents="none" style={[style, parado]}>{children}</View>;
  if (naWeb) return <View pointerEvents="none" style={[style, parado, estilos[tipo]]}>{children}</View>;
  return <LacoNativo tipo={tipo} style={style}>{children}</LacoNativo>;
}

function LacoNativo({ tipo, children, style }: { tipo: TipoLaco; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const { ms, vezes } = RITMO[tipo];
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }), { iterations: vezes });
    a.start();
    return () => a.stop();
  }, [tipo, v]);
  const passa = (inputRange: number[], outputRange: number[] | string[]) => v.interpolate({ inputRange, outputRange: outputRange as number[] });
  const mov = {
    balanco: { transform: [{ rotate: passa([0, 0.25, 0.75, 1], ['0deg', '-26deg', '14deg', '0deg']) }] },
    piscar: { opacity: passa([0, 0.44, 0.46, 0.5, 0.52, 1], [0, 0, 1, 1, 0, 0]) },
    flutuar: { transform: [{ translateY: passa([0, 0.5, 1], [0, -4, 0]) }] },
    onda: { opacity: passa([0, 0.1, 1], [0, 0.5, 0]), transform: [{ scale: passa([0, 1], [1, 1.7]) }] },
  }[tipo];
  return <Animated.View pointerEvents="none" style={[style, mov as never]}>{children}</Animated.View>;
}

const web = (tipo: TipoLaco, quadros: object, curva = 'ease-in-out') => (naWeb ? {
  animationKeyframes: quadros, animationDuration: `${RITMO[tipo].ms}ms`, animationIterationCount: RITMO[tipo].vezes, animationTimingFunction: curva,
} : {}) as ViewStyle;

const estilos = StyleSheet.create({
  balanco: web('balanco', { '0%': { transform: 'rotate(0deg)' }, '25%': { transform: 'rotate(-26deg)' }, '75%': { transform: 'rotate(14deg)' }, '100%': { transform: 'rotate(0deg)' } }),
  piscar: web('piscar', { '0%': { opacity: 0 }, '44%': { opacity: 0 }, '46%': { opacity: 1 }, '50%': { opacity: 1 }, '52%': { opacity: 0 }, '100%': { opacity: 0 } }, 'linear'),
  flutuar: web('flutuar', { '0%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-4px)' }, '100%': { transform: 'translateY(0px)' } }),
  onda: web('onda', { '0%': { opacity: 0, transform: 'scale(1)' }, '10%': { opacity: 0.5, transform: 'scale(1.05)' }, '100%': { opacity: 0, transform: 'scale(1.7)' } }, 'ease-out'),
});
