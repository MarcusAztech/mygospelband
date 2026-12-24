import { tr } from '@/lib/idioma';
import type { Ministerio } from '@mgb/contratos';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Avatar } from '../avatar';
import { cores, fontes } from '../tema';
import { coresDosMinisterios } from './cores';

// Lugares em volta da igreja (em % da largura e altura do mapa), na ordem em que os ministérios entram.
const LUGARES = [
  [16, 30], [84, 30], [14, 74], [86, 74], [36, 88], [64, 88], [50, 14], [30, 52], [70, 52],
] as const;

/** Igreja em pixel art no centro do mapa. */
function Igreja({ cor }: { cor: string }) {
  return (
    <G>
      <Rect x={168} y={52} width={24} height={34} fill={cor} />
      <Path d="M164 54 L180 34 L196 54 Z" fill={cor} />
      <Rect x={178} y={20} width={4} height={14} fill={cores.ambar} />
      <Rect x={174} y={24} width={12} height={4} fill={cores.ambar} />
      <Rect x={146} y={78} width={68} height={42} fill={cores.cartao} stroke={cor} strokeWidth={4} />
      <Path d="M140 80 L180 58 L220 80 Z" fill={cor} />
      <Rect x={172} y={96} width={16} height={24} fill={cor} />
      <Rect x={154} y={88} width={10} height={10} fill={cores.ambar} />
      <Rect x={196} y={88} width={10} height={10} fill={cores.ambar} />
      <Rect x={176} y={62} width={8} height={8} fill={cores.ambar} />
    </G>
  );
}

/**
 * Mapa da igreja: a igreja no centro e cada ministério como uma casinha em volta.
 * Tocar num ministério abre o palco dele.
 */
export function MapaIgreja({ nomeIgreja, ministerios, corIgreja, aoAbrir }: {
  nomeIgreja: string;
  ministerios: Ministerio[];
  corIgreja: string;
  aoAbrir: (id: string) => void;
}) {
  const visiveis = ministerios.slice(0, LUGARES.length);
  const corPorId = coresDosMinisterios(ministerios);
  return (
    <View style={estilos.mapa} accessibilityLabel={tr('Mapa da {0}', nomeIgreja)}>
      <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={360} height={240} fill={cores.certoClaro} />
        {/* caminhos de terra saindo da igreja até cada ministério */}
        {visiveis.map((m, i) => {
          const [x, y] = LUGARES[i]!;
          return <Path key={m.id} d={`M180 110 Q ${(180 + x * 3.6) / 2} ${(110 + y * 2.4) / 2 + 18} ${x * 3.6} ${y * 2.4}`}
            stroke={cores.ambarClaro} strokeWidth={10} fill="none" strokeLinecap="round" />;
        })}
        {/* árvores e arbustos */}
        {[[40, 130], [320, 140], [110, 30], [250, 26], [120, 200], [240, 205], [16, 200], [344, 206]].map(([x, y]) => (
          <G key={`${x}-${y}`}>
            <Rect x={x! - 2} y={y! + 4} width={4} height={8} fill={cores.ambarDegrau} />
            <Circle cx={x} cy={y} r={9} fill={cores.certo} opacity={0.75} />
          </G>
        ))}
        <Ellipse cx={180} cy={122} rx={62} ry={10} fill={cores.certo} opacity={0.25} />
        <Igreja cor={corIgreja} />
      </Svg>

      <Text style={[estilos.nomeIgreja, { color: cores.texto }]} numberOfLines={1}>{nomeIgreja}</Text>

      {visiveis.map((m, i) => {
        const [x, y] = LUGARES[i]!;
        const cor = corPorId.get(m.id)!;
        return (
          <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={tr('Abrir {0}', m.nome)} onPress={() => aoAbrir(m.id)}
            style={[estilos.lugar, { left: `${x}%`, top: `${y}%` }]}>
            <Svg width={44} height={36} viewBox="0 0 22 18" aria-hidden>
              <Path d="M1 8 L11 1 L21 8 Z" fill={cor} />
              <Rect x={3} y={8} width={16} height={10} fill={cores.cartao} stroke={cor} strokeWidth={1.5} />
              <Rect x={9} y={11} width={4} height={7} fill={cor} />
            </Svg>
            <View style={[estilos.placa, { borderColor: cor }]}>
              <Text style={estilos.textoPlaca} numberOfLines={1}>{m.nome}</Text>
            </View>
            {m.membros.length > 0 && (
              <View style={estilos.rostos}>
                {m.membros.slice(0, 3).map((p) => <Avatar key={p.membroId} nome={p.nome} pixel={p.avatar} tamanho={18} />)}
                {m.membros.length > 3 && <Text style={estilos.mais}>{`+${m.membros.length - 3}`}</Text>}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  mapa: { width: '100%', aspectRatio: 1.5, borderRadius: 24, overflow: 'hidden', backgroundColor: cores.certoClaro },
  nomeIgreja: { position: 'absolute', left: 0, right: 0, top: '51%', textAlign: 'center', fontFamily: fontes.tituloForte, fontSize: 13 },
  lugar: { position: 'absolute', alignItems: 'center', transform: [{ translateX: -40 }, { translateY: -22 }], width: 80 },
  placa: { marginTop: -2, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: cores.cartao, borderWidth: 2, maxWidth: 96 },
  textoPlaca: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.texto },
  rostos: { flexDirection: 'row', marginTop: 2, gap: -4, alignItems: 'center' },
  mais: { fontFamily: fontes.textoForte, fontSize: 10, color: cores.texto, marginLeft: 6 },
});
