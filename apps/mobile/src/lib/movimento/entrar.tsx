import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { esperaNaFila } from './fila';
import { menosMovimento, useMenosMovimento } from './menos';

const naWeb = Platform.OS === 'web';

interface Fila { proximo: () => number }
const FilaDaTela = createContext<Fila | null>(null);

/** A tela dá a vez a cada cartão, na ordem em que aparecem. */
export function OrdemDeEntrada({ children }: { children: ReactNode }) {
  const [fila] = useState<Fila>(() => {
    const inicio = Date.now();
    let n = 0;
    return { proximo: () => esperaNaFila(n++, Date.now() - inicio) };
  });
  return <FilaDaTela.Provider value={fila}>{children}</FilaDaTela.Provider>;
}

/**
 * Entra subindo de leve. No navegador é animação CSS (não ocupa o JavaScript) e, ao terminar, não sobra
 * `transform` no elemento. No celular é o Animated com o motor nativo.
 */
export function Entrar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const fila = useContext(FilaDaTela);
  const [espera] = useState(() => fila?.proximo() ?? 0);
  const menos = useMenosMovimento();
  if (naWeb) return <View style={[style, !menos && estilos.entra, !menos && ({ animationDelay: `${espera}ms` } as object)]}>{children}</View>;
  return <EntrarNativo espera={espera} style={style}>{children}</EntrarNativo>;
}

function EntrarNativo({ children, espera, style }: { children: ReactNode; espera: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(menosMovimento() ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 340, delay: menosMovimento() ? 0 : espera, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, espera]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>
  );
}

const estilos = StyleSheet.create({
  entra: (naWeb ? {
    animationKeyframes: { from: { opacity: 0, transform: 'translateY(14px) scale(0.985)' }, to: { opacity: 1, transform: 'none' } },
    animationDuration: '360ms', animationTimingFunction: 'cubic-bezier(.2,.8,.3,1)', animationFillMode: 'backwards',
  } : {}) as ViewStyle,
});
