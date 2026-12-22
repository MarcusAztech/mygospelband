import { notaDaParte, type ParteMapa, type QuemToca } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { espera } from './meus-instrumentos';

/** As partes da música na ordem, para ler de relance. Com `meus`, a parte em que a pessoa não toca fica apagada. */
export function MapaEmFila({ mapa, meus = [] }: { mapa: ParteMapa[]; meus?: QuemToca[] }) {
  if (mapa.length === 0) return null;
  return (
    <View style={estilos.mapa} accessibilityLabel="Mapa da música">
      {mapa.map((p, n) => (
        <View key={n} style={[estilos.parte, espera(p, meus) && estilos.espera]}>
          <Text style={estilos.nome}>{p.vezes > 1 ? `${p.parte} ×${p.vezes}` : p.parte}</Text>
          {!!notaDaParte(p) && <Text style={estilos.nota}>{notaDaParte(p)}</Text>}
          {espera(p, meus) && <Text style={estilos.nota}>Você espera</Text>}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  mapa: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  parte: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: cores.primariaFundo, maxWidth: '100%' },
  espera: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: cores.campoBorda },
  nome: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
});
