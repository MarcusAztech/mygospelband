import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { IconeInstrumento } from '@/lib/instrumentos';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { menosMovimento } from './menos';

export interface Ligacao { chave: string; funcao: string; titulo: string; detalhe?: string; abrir: () => void }

const ALTURA = 60;
const LARGURA = 40;

/** A que outras partes do app isto está ligado: um galho para cada uma, desenhado de cima para baixo. Tocar leva até lá. */
export function Ligacoes({ itens }: { itens: Ligacao[] }) {
  const total = itens.length * ALTURA;
  const v = useRef(new Animated.Value(menosMovimento() ? 1 : 0)).current;
  useEffect(() => {
    // Altura não anda no motor nativo; é um desenho só, uma vez.
    const a = Animated.timing(v, { toValue: 1, duration: menosMovimento() ? 0 : 260 + itens.length * 160, delay: menosMovimento() ? 0 : 200, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [v, itens.length]);
  if (!itens.length) return null;
  return (
    <View style={{ height: total }}>
      <Animated.View pointerEvents="none" style={[estilos.galhos, { height: v.interpolate({ inputRange: [0, 1], outputRange: [0, total] }) }]}>
        <Svg width={LARGURA} height={total} viewBox={`0 0 ${LARGURA} ${total}`} aria-hidden>
          <Circle cx={12} cy={5} r={5} fill={cores.ambar} />
          {itens.map((i, n) => {
            const y = n * ALTURA + ALTURA / 2;
            return <Path key={i.chave} d={`M12 5 V${y - 16} Q12 ${y} 28 ${y} H${LARGURA}`} stroke={cores.ambar} strokeWidth={3} fill="none" strokeLinecap="round" />;
          })}
        </Svg>
      </Animated.View>
      {itens.map((i) => (
        <Pressable key={i.chave} accessibilityRole="link" accessibilityLabel={[i.titulo, i.detalhe].filter(Boolean).join(', ')} onPress={i.abrir}
          style={({ pressed }) => [estilos.linha, pressed && { transform: [{ translateX: 4 }] }]}>
          <View style={estilos.icone}><IconeInstrumento funcao={i.funcao} cor={cores.primariaTexto} tamanho={20} /></View>
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo} numberOfLines={1}>{i.titulo}</Text>
            {i.detalhe && <Text style={estilos.detalhe} numberOfLines={1}>{i.detalhe}</Text>}
          </View>
          <Text style={estilos.seta}>›</Text>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  galhos: { position: 'absolute', left: 0, top: 0, width: LARGURA, overflow: 'hidden' },
  linha: { height: ALTURA - 8, marginVertical: 4, marginLeft: LARGURA, paddingHorizontal: espaco.p + 2, flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  icone: { width: 34, height: 34, borderRadius: 12, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  detalhe: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
