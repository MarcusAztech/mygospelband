import { tr } from '@/lib/idioma';
import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes } from '../tema';

const ALTURA = 72;

/** Notas de 0 a 100, da mais antiga para a mais nova, com a última em destaque. */
export function BarrasDeNotas({ notas, altura = ALTURA }: { notas: number[]; altura?: number }) {
  return (
    <View style={[estilos.barras, { height: altura + 22 }]} accessible accessibilityLabel={tr('Últimas notas: {0}', notas.join(', '))}>
      {notas.map((nota, i) => (
        <View key={i} style={estilos.coluna}>
          <Text style={estilos.nota}>{nota}</Text>
          <View style={[estilos.barra, { height: Math.max(4, (nota / 100) * altura) }, i === notas.length - 1 && estilos.ultima]} />
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: espaco.p },
  coluna: { flex: 1, maxWidth: 40, alignItems: 'center', gap: 2 },
  barra: { width: '100%', borderRadius: 6, backgroundColor: cores.primariaClara },
  ultima: { backgroundColor: cores.primaria },
  nota: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
});
