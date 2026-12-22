import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from './tema';
import { pressionado } from '@/lib/acessivel';

/** Escolha rápida por toque (membros, funções, músicas). */
export function Pilulas<T extends string>({ opcoes, valor, aoEscolher }: {
  opcoes: { valor: T; rotulo: string; icone?: (ativa: boolean) => ReactNode }[];
  valor: T | null;
  aoEscolher: (v: T) => void;
}) {
  return (
    <View style={estilos.linha}>
      {opcoes.map((o) => {
        const ativa = o.valor === valor;
        return (
          <Pressable key={o.valor} onPress={() => aoEscolher(o.valor)} accessibilityRole="button"
            {...pressionado(ativa)} style={[estilos.pilula, ativa && estilos.ativa]}>
            {o.icone?.(ativa)}
            <Text style={[estilos.texto, ativa && { color: cores.sobrePrimaria }]}>{o.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pilula: {
    borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
    borderRadius: raio.pilula, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  ativa: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  texto: { color: cores.texto, fontFamily: fontes.textoForte, fontSize: 14 },
});
