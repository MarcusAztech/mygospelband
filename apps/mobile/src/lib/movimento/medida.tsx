import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { numeroNoTempo } from './fila';
import { menosMovimento } from './menos';

/** O recheio de uma barra de progresso: cresce até o valor e, quando ele muda, anda do lugar em que estava. */
export function RecheioDaBarra({ percentual, style }: { percentual: number; style: StyleProp<ViewStyle> }) {
  const alvo = Math.min(100, Math.max(0, percentual));
  const v = useRef(new Animated.Value(menosMovimento() ? alvo : 0)).current;
  useEffect(() => {
    // A largura não anda no motor nativo; é uma barra só, por menos de um segundo.
    const a = Animated.timing(v, { toValue: alvo, duration: menosMovimento() ? 0 : 700, delay: menosMovimento() ? 0 : 150, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [alvo, v]);
  return <Animated.View style={[style, { width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />;
}

/** Nota ou porcentagem que sobe até o valor. O leitor de tela lê só o valor final. */
export function NumeroVivo({ valor, sufixo = '', style }: { valor: number; sufixo?: string; style: StyleProp<TextStyle> }) {
  const [visto, setVisto] = useState(() => (menosMovimento() ? valor : 0));
  useEffect(() => {
    if (menosMovimento()) { setVisto(valor); return; }
    const inicio = Date.now();
    let quadro = 0;
    const andar = () => {
      const f = (Date.now() - inicio) / 800;
      setVisto(numeroNoTempo(valor, f));
      if (f < 1) quadro = requestAnimationFrame(andar);
    };
    quadro = requestAnimationFrame(andar);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  if (Platform.OS !== 'web') return <Text style={style} accessibilityLabel={`${valor}${sufixo}`}>{`${visto}${sufixo}`}</Text>;
  return (
    <View>
      <Text style={style} aria-hidden>{`${visto}${sufixo}`}</Text>
      <Text style={SO_LEITOR}>{`${valor}${sufixo}`}</Text>
    </View>
  );
}

/** Some da tela, mas o leitor de tela lê. */
const SO_LEITOR = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 } as const;
