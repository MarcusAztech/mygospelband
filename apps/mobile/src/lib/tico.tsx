import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { Entrar } from './movimento/entrar';
import { Laco } from './movimento/laco';
import { cores, espaco, fontes, raio, sombraCartao } from './tema';

export type Humor = 'sorrindo' | 'desconfiado' | 'animado';

/** Tico, o metrônomo sincero (mascote original do protótipo). */
export function Tico({ tamanho = 64, humor = 'sorrindo' }: { tamanho?: number; humor?: Humor }) {
  const desconfiado = humor === 'desconfiado';
  const rotulo = { sorrindo: tr('Tico sorrindo'), desconfiado: tr('Tico com a sobrancelha levantada'), animado: tr('Tico animado') }[humor];
  const altura = (tamanho * 140) / 120;
  return (
    <View style={{ width: tamanho, height: altura }}>
      <Svg width={tamanho} height={altura} viewBox="0 0 120 140" accessibilityLabel={rotulo} role="img">
        <Ellipse cx={60} cy={136} rx={40} ry={4} fill={cores.texto} opacity={0.12} />
        <Path d="M50 18 h20 a6 6 0 0 1 5.9 4.9 L93 122 a6 6 0 0 1 -5.9 7 H32.9 a6 6 0 0 1 -5.9 -7 L44.1 22.9 A6 6 0 0 1 50 18z"
          fill={cores.primaria} />
        <Path d="M53 26 h14 l12 64 H41z" fill="#ECEAFB" opacity={0.16} />
        <Rect x={24} y={118} width={72} height={14} rx={6} fill={cores.primariaDegrau} />
        <Circle cx={60} cy={14} r={6} fill={cores.ambar} />
        <Ellipse cx={50} cy={62} rx={8.5} ry={9.5} fill="#fff" />
        <Ellipse cx={70} cy={62} rx={8.5} ry={9.5} fill="#fff" />
        <Circle cx={52} cy={64} r={4.2} fill="#17162B" />
        <Circle cx={72} cy={64} r={4.2} fill="#17162B" />
        <Circle cx={53.5} cy={62.5} r={1.3} fill="#fff" />
        <Circle cx={73.5} cy={62.5} r={1.3} fill="#fff" />
        <Circle cx={42} cy={76} r={4} fill={cores.rosto} opacity={0.55} />
        <Circle cx={78} cy={76} r={4} fill={cores.rosto} opacity={0.55} />
        {desconfiado ? (
          <>
            <Path d="M42 48 l14 3 M64 46 l14 -4" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" />
            <Path d="M52 82 h16" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" />
          </>
        ) : humor === 'animado' ? (
          <Path d="M49 78 q11 14 22 0z" fill="#fff" />
        ) : (
          <Path d="M51 80 q9 9 18 0" stroke="#fff" strokeWidth={3.2} fill="none" strokeLinecap="round" />
        )}
      </Svg>
      {/* A pálpebra e a haste são camadas por cima, para mexer sem redesenhar o Tico. */}
      <Laco tipo="piscar" style={estilos.camada}>
        <Svg width={tamanho} height={altura} viewBox="0 0 120 140" aria-hidden>
          <Ellipse cx={50} cy={62} rx={9} ry={10} fill={cores.primaria} />
          <Ellipse cx={70} cy={62} rx={9} ry={10} fill={cores.primaria} />
          <Path d="M43 64 q7 5 14 0 M63 64 q7 5 14 0" stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
        </Svg>
      </Laco>
      <Laco tipo="balanco" style={[estilos.camada, estilos.haste]}>
        <Svg width={tamanho} height={altura} viewBox="0 0 120 140" aria-hidden>
          <Path d={desconfiado ? 'M80 104 L110 74' : 'M80 104 L108 52'} stroke={cores.ambar} strokeWidth={5} strokeLinecap="round" />
          <Rect x={desconfiado ? 94 : 92.6} y={desconfiado ? 77 : 61.6} width={14} height={12} rx={3} fill={cores.ambar} stroke="#17162B" strokeWidth={1.5} />
        </Svg>
      </Laco>
    </View>
  );
}

/** O Tico falando: balão ao lado do desenho. */
export function TicoDiz({ children, humor }: { children: string; humor?: Humor }) {
  // Tocar no Tico faz ele marcar o tempo de novo.
  const [toques, setToques] = useState(0);
  return (
    <Entrar style={estilos.linha}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Tico, o metrônomo. Toque para ele balançar')} onPress={() => setToques((n) => n + 1)}
        style={({ pressed }) => pressed && { transform: [{ scale: 0.92 }] }}>
        <Tico key={toques} tamanho={56} humor={humor} />
      </Pressable>
      <View style={estilos.balao}>
        <Text style={estilos.nome}>{tr('Tico')}</Text>
        <Text style={estilos.fala}>{children}</Text>
      </View>
    </Entrar>
  );
}

const estilos = StyleSheet.create({
  camada: { position: 'absolute', left: 0, top: 0 },
  // O pé da haste, em (80, 104) no desenho de 120 por 140.
  haste: { transformOrigin: '66.7% 74.3%' },
  linha: { flexDirection: 'row', alignItems: 'flex-end', gap: espaco.p },
  balao: {
    flex: 1,
    backgroundColor: cores.cartao,
    borderRadius: raio.cartao,
    borderBottomLeftRadius: 6,
    padding: espaco.m,
    gap: 2,
    ...sombraCartao,
  },
  nome: { fontFamily: fontes.titulo, fontSize: 13, color: cores.primariaTexto },
  fala: { fontFamily: fontes.textoMedio, fontSize: 15, lineHeight: 21, color: cores.texto },
});
