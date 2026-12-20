import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { cores, espaco } from './tema';

export function Tela({ children }: { children: ReactNode }) {
  return <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>{children}</ScrollView>;
}

export function Cartao({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <View style={estilos.cartao}>
      <Text style={estilos.titulo}>{titulo}</Text>
      {children}
    </View>
  );
}

export function Texto({ children, suave }: { children: ReactNode; suave?: boolean }) {
  return <Text style={suave ? estilos.suave : estilos.texto}>{children}</Text>;
}

/** Tela que ainda vai ser construída, com a fase e o que vai ter. */
export function EmBreve({ titulo, descricao, fase }: { titulo: string; descricao: string; fase: string }) {
  return (
    <Tela>
      <Cartao titulo={titulo}>
        <Texto>{descricao}</Texto>
        <Texto suave>{fase}</Texto>
      </Cartao>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.m, gap: espaco.m },
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: 16,
    padding: espaco.m,
    gap: espaco.p,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  titulo: { fontSize: 18, fontWeight: '700', color: cores.texto },
  texto: { fontSize: 15, color: cores.texto, lineHeight: 21 },
  suave: { fontSize: 13, color: cores.textoSuave },
});
