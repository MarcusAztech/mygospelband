import type { ParteMapa } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';

/** As partes da música na ordem, para ler de relance. */
export function MapaEmFila({ mapa }: { mapa: ParteMapa[] }) {
  if (mapa.length === 0) return null;
  return (
    <View style={estilos.mapa} accessibilityLabel="Mapa da música">
      {mapa.map((p, n) => (
        <View key={n} style={estilos.parte}>
          <Text style={estilos.nome}>{p.vezes > 1 ? `${p.parte} ×${p.vezes}` : p.parte}</Text>
          {p.observacao && <Text style={estilos.nota}>{p.observacao}</Text>}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  mapa: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  parte: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: cores.primariaFundo, maxWidth: '100%' },
  nome: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
});
