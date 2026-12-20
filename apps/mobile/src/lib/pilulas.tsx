import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco } from './tema';

/** Escolha rápida por toque (membros, funções, músicas). */
export function Pilulas<T extends string>({ opcoes, valor, aoEscolher }: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T | null;
  aoEscolher: (v: T) => void;
}) {
  return (
    <View style={estilos.linha}>
      {opcoes.map((o) => {
        const ativa = o.valor === valor;
        return (
          <Pressable key={o.valor} onPress={() => aoEscolher(o.valor)} accessibilityRole="button"
            accessibilityState={{ selected: ativa }} style={[estilos.pilula, ativa && estilos.ativa]}>
            <Text style={[estilos.texto, ativa && { color: '#fff' }]}>{o.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pilula: { borderWidth: 1, borderColor: cores.primaria, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  ativa: { backgroundColor: cores.primaria },
  texto: { color: cores.primaria, fontWeight: '600' },
});
