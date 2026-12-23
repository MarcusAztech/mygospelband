import { coresNoPalco, CORES_LUZ, type CenaLuz } from '@mgb/contratos';
import { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { msDoPulso } from './luz';

const NATIVO = Platform.OS !== 'web';
const FEIXES = [[50, 'M50 24 L10 230 L130 230 Z'], [130, 'M130 24 L90 230 L200 230 Z'], [230, 'M230 24 L170 230 L280 230 Z'], [310, 'M310 24 L250 230 L350 230 Z']] as const;
const PONTOS = FEIXES.map(([x]) => ({ x: x / 360, y: 0 }));

/** Refletores de uma cena, no mesmo desenho do palco (360 x 260). */
function Camada({ cena }: { cena: CenaLuz }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const cores = coresNoPalco(cena, PONTOS);
  const forca = cena.intensidade / 100;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="none">
      <Defs>
        {cores.map((c, i) => (
          <LinearGradient key={i} id={`${id}${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c} stopOpacity={0.95 * forca} /><Stop offset="1" stopColor={c} stopOpacity={0.12 * forca} />
          </LinearGradient>
        ))}
      </Defs>
      <Rect x={0} y={0} width={360} height={260} fill={CORES_LUZ[cena.cores[0]!]} opacity={0.14 * forca} />
      {FEIXES.map(([x, d], i) => <Path key={x} d={d} fill={`url(#${id}${i})`} />)}
      {FEIXES.map(([x], i) => <Rect key={x} x={x - 7} y={14} width={14} height={10} fill={cores[i]} opacity={0.25 + 0.75 * forca} />)}
    </Svg>
  );
}

/** Luz de uma cena sobre o palco: troca aos poucos, respira ou pulsa como a cena manda. */
export function FeixesDeLuz({ cena, bpm }: { cena: CenaLuz; bpm: number | null }) {
  const [camadas, setCamadas] = useState<{ atual: CenaLuz; anterior: CenaLuz | null }>({ atual: cena, anterior: null });
  const entrada = useRef(new Animated.Value(1)).current;
  const vida = useRef(new Animated.Value(1)).current;
  const [menosMovimento, setMenosMovimento] = useState(false);

  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setMenosMovimento).catch(() => {}); }, []);

  // Compara o conteúdo: digitar em outro campo da tela não reinicia a troca.
  const chave = JSON.stringify(cena);
  useEffect(() => {
    setCamadas((c) => (JSON.stringify(c.atual) === chave ? c : { atual: JSON.parse(chave) as CenaLuz, anterior: c.atual }));
  }, [chave]);
  useEffect(() => {
    if (!camadas.anterior) return;
    entrada.setValue(0);
    const a = Animated.timing(entrada, { toValue: 1, duration: camadas.atual.transicaoSegundos * 1000, useNativeDriver: NATIVO });
    a.start();
    return () => a.stop();
  }, [camadas, entrada]);

  const { movimento } = camadas.atual;
  useEffect(() => {
    vida.setValue(1);
    if (movimento === 'parado' || menosMovimento) return;
    const pulso = msDoPulso(bpm);
    const pulsar = movimento === 'pulsar';
    // Pulsar: acende no tempo e cai. Respirar: vai e volta em quatro pulsos.
    const passos = pulsar
      ? [Animated.timing(vida, { toValue: 0.45, duration: pulso * 0.8, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }),
        Animated.timing(vida, { toValue: 1, duration: pulso * 0.2, useNativeDriver: NATIVO })]
      : [0.55, 1].map((toValue) => Animated.timing(vida, { toValue, duration: pulso * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }));
    const a = Animated.loop(Animated.sequence(passos));
    a.start();
    return () => a.stop();
  }, [movimento, bpm, menosMovimento, vida]);

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: vida }]}>
      {camadas.anterior && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: entrada.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          <Camada cena={camadas.anterior} />
        </Animated.View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: entrada }]}><Camada cena={camadas.atual} /></Animated.View>
    </Animated.View>
  );
}
