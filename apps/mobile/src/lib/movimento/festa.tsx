import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { cores } from '@/lib/tema';
import { particulas } from './fila';
import { useMenosMovimento } from './menos';

/** Desenhos de 8 por 8 em pixel art: colcheia, duas colcheias e estrela. */
const DESENHOS = [
  ['...##...', '...###..', '...#.##.', '...#..#.', '...#....', '.###....', '####....', '.##.....'],
  ['..######', '..######', '..#....#', '..#....#', '..#....#', '.##...##', '###..###', '.#....#.'],
  ['...##...', '...##...', '########', '.######.', '..####..', '.######.', '.##..##.', '.#....#.'],
];
const NOTAS = particulas(16);
const MS = 1500;

function Pixel({ tipo, cor, tamanho }: { tipo: number; cor: string; tamanho: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 8 8" aria-hidden>
      {DESENHOS[tipo]!.flatMap((linha, y) => [...linha].map((c, x) => (c === '#' ? <Rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={cor} /> : null)))}
    </Svg>
  );
}

/** Uma chuva curta de notas em pixel art. `quando` mudou para verdadeiro: comemora uma vez. */
export function Festa({ quando }: { quando: boolean }) {
  const menos = useMenosMovimento();
  const v = useRef(new Animated.Value(0)).current;
  const [viva, setViva] = useState(false);
  useEffect(() => {
    if (!quando || menos) return;
    setViva(true);
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: MS, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    a.start(({ finished }) => { if (finished) setViva(false); });
    return () => { a.stop(); setViva(false); };
  }, [quando, menos, v]);
  if (!viva) return null;
  const tintas = [cores.ambar, cores.rosto, cores.primaria];
  return (
    <View pointerEvents="none" aria-hidden style={estilos.area}>
      {NOTAS.map((p, i) => {
        const ini = p.atraso;
        return (
          <Animated.View key={i} style={[estilos.nota, {
            opacity: v.interpolate({ inputRange: [0, ini + 0.02, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] }) },
              { translateY: v.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -p.subida, -p.subida * 0.35] }) },
              { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.giro}deg`] }) },
            ],
          }]}>
            <Pixel tipo={p.tipo} cor={tintas[i % 3]!} tamanho={p.tamanho} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  area: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 0, alignItems: 'center', zIndex: 5 },
  nota: { position: 'absolute', bottom: 0 },
});
