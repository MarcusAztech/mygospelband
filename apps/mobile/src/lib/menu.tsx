import { Pressable, StyleSheet, Text } from 'react-native';
import { cores, espaco, fontes } from './tema';

/** Uma linha de menu dentro de um cartão: o nome do destino e a seta. */
export function LinhaMenu({ titulo, onPress }: { titulo: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [estilos.linha, pressed && estilos.apertada]}>
      <Text style={estilos.texto}>{titulo}</Text>
      <Text style={estilos.seta} aria-hidden>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44, paddingVertical: espaco.p },
  apertada: { opacity: 0.6 },
  texto: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
