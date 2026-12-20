import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { cores, espaco } from './tema';

export function Campo(props: ComponentProps<typeof TextInput>) {
  return <TextInput placeholderTextColor={cores.textoSuave} {...props} style={[estilos.campo, props.style]} />;
}

export function Botao({ titulo, onPress, carregando, desabilitado, secundario }: {
  titulo: string;
  onPress: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  secundario?: boolean;
}) {
  const inativo = desabilitado || carregando;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inativo}
      style={({ pressed }) => [
        estilos.botao,
        secundario && estilos.secundario,
        (pressed || inativo) && { opacity: 0.6 },
      ]}>
      {carregando
        ? <ActivityIndicator color={secundario ? cores.primaria : '#fff'} />
        : <Text style={[estilos.textoBotao, secundario && { color: cores.primaria }]}>{titulo}</Text>}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  campo: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    paddingHorizontal: espaco.m,
    paddingVertical: 12,
    fontSize: 16,
    color: cores.texto,
    backgroundColor: '#fff',
  },
  botao: { backgroundColor: cores.primaria, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  secundario: { backgroundColor: 'transparent', borderWidth: 1, borderColor: cores.primaria },
  textoBotao: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
