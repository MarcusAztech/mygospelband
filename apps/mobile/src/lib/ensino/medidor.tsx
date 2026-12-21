import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';

/** Ponteiro do afinador: centro = afinado; esquerda bemol, direita sustenido. */
export function Medidor({ cents, tolerancia }: { cents: number | null; tolerancia: number }) {
  const limitado = cents === null ? 0 : Math.max(-100, Math.min(100, cents));
  const afinado = cents !== null && Math.abs(cents) <= tolerancia;
  return (
    <View style={estilos.medidor} accessibilityLabel={cents === null ? 'Sem som' : `${Math.round(cents)} cents`}>
      <View style={[estilos.faixa, { left: `${50 - tolerancia / 2}%`, width: `${tolerancia}%` }]} />
      <View style={estilos.centro} />
      {cents !== null && <View style={[estilos.ponteiro, { left: `${50 + limitado / 2}%`, backgroundColor: afinado ? cores.certo : cores.alerta }]} />}
      <Text style={[estilos.legenda, { left: 8 }]}>♭</Text>
      <Text style={[estilos.legenda, { right: 8 }]}>♯</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  medidor: { height: 56, borderRadius: 16, backgroundColor: cores.neutroSuave, position: 'relative', overflow: 'hidden' },
  faixa: { position: 'absolute', top: 0, bottom: 0, backgroundColor: cores.certoClaro },
  centro: { position: 'absolute', left: '50%', top: 8, bottom: 8, width: 2, backgroundColor: cores.textoSuave },
  ponteiro: { position: 'absolute', top: 6, bottom: 6, width: 8, marginLeft: -4, borderRadius: 4 },
  legenda: { position: 'absolute', top: 14, fontFamily: fontes.titulo, fontSize: 20, color: cores.textoSuave },
});
