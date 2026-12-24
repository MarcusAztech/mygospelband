import { tr } from '@/lib/idioma';
import type { MusicoPerto } from '@mgb/contratos';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { pressionado } from '../acessivel';
import { Avatar } from '../avatar';
import { cores, espaco, fontes, raio } from '../tema';
import { Tico } from '../tico';
import { noMapa } from './dados';

const LADO = 300;
const ROSTO = 40;

/** Quem toca por perto, em anéis de distância. A direção não é a de verdade: diria onde a pessoa mora. */
export function MapaDaRede({ itens, raioKm, escolhido, aoEscolher }: {
  itens: MusicoPerto[]; raioKm: number; escolhido: string | null; aoEscolher: (id: string) => void;
}) {
  const visiveis = itens.slice(0, 16);
  const lugares = noMapa(visiveis, raioKm);
  return (
    <View style={{ gap: espaco.p }}>
      <View style={estilos.mapa} accessibilityLabel={tr('{0} músicos em anéis de distância, até {1} km', visiveis.length, raioKm)}>
        <Svg width={LADO} height={LADO} viewBox="-1 -1 2 2" style={StyleSheet.absoluteFill}>
          {[0.98, 0.7, 0.42].map((r, i) => <Circle key={r} r={r} fill={i % 2 ? cores.cartao : cores.primariaClara} stroke={cores.campoBorda} strokeWidth={0.008} />)}
        </Svg>
        <View style={estilos.centro}><Tico tamanho={44} /></View>
        {visiveis.map((m, i) => (
          <Pressable key={m.usuarioId} accessibilityRole="button" accessibilityLabel={tr('{0}, até {1} km', m.nome, m.ateKm)} {...pressionado(m.usuarioId === escolhido)}
            onPress={() => aoEscolher(m.usuarioId)}
            style={[estilos.rosto, { left: LADO / 2 * (1 + lugares[i]!.x) - 24, top: LADO / 2 * (1 + lugares[i]!.y) - 24 }, m.usuarioId === escolhido && { borderColor: cores.primaria }]}>
            <Avatar nome={m.nome} pixel={m.avatar} tamanho={ROSTO} />
          </Pressable>
        ))}
      </View>
      <Text style={estilos.legenda}>{tr('Mais longe do Tico, mais longe de você. O círculo todo tem {0} km. A direção é sorteada, para ninguém descobrir onde a pessoa mora.', raioKm)}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  mapa: { width: LADO, height: LADO, alignSelf: 'center' },
  centro: { position: 'absolute', left: LADO / 2 - 22, top: LADO / 2 - 22 },
  rosto: { position: 'absolute', width: 48, height: 48, borderRadius: raio.pilula, borderWidth: 4, borderColor: 'transparent' },
  legenda: { fontFamily: fontes.texto, fontSize: 13, lineHeight: 18, color: cores.textoSuave, textAlign: 'center' },
});
