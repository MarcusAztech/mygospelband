import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { cores, espaco, fontes, raio } from './tema';

export function Campo(props: ComponentProps<typeof TextInput>) {
  const [foco, setFoco] = useState(false);
  return (
    <TextInput
      placeholderTextColor={cores.textoSuave}
      selectionColor={cores.primaria}
      {...props}
      onFocus={(e) => { setFoco(true); props.onFocus?.(e); }}
      onBlur={(e) => { setFoco(false); props.onBlur?.(e); }}
      style={[estilos.campo, foco && estilos.campoFoco, props.style]}
    />
  );
}

type Variante = 'primario' | 'ambar' | 'secundario';

/** Botão pílula com "degrau" embaixo, como um botão de brinquedo bem feito: afunda ao tocar. */
export function Botao({ titulo, onPress, carregando, desabilitado, secundario, variante }: {
  titulo: string;
  onPress: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  secundario?: boolean;
  variante?: Variante;
}) {
  const v: Variante = variante ?? (secundario ? 'secundario' : 'primario');
  const inativo = desabilitado || carregando;
  const p = {
    primario: { fundo: cores.primaria, degrau: cores.primariaDegrau, texto: cores.sobrePrimaria, borda: 'transparent' },
    ambar: { fundo: cores.ambar, degrau: cores.ambarDegrau, texto: '#17162B' /* âmbar é claro nos dois temas */, borda: 'transparent' },
    secundario: { fundo: cores.cartao, degrau: cores.campoBorda, texto: cores.primariaTexto, borda: cores.campoBorda },
  }[v];
  const altura = v === 'secundario' ? 3 : 4;
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={!!inativo} aria-busy={!!carregando}
      onPress={onPress}
      disabled={inativo}
      style={[estilos.base, { backgroundColor: p.degrau, paddingBottom: altura }, inativo && { opacity: 0.5 }]}>
      {({ pressed }) => (
        <View style={[
          estilos.face, estilos.macio,
          { backgroundColor: p.fundo, borderColor: p.borda, borderWidth: v === 'secundario' ? 2 : 0 },
          pressed && { transform: [{ translateY: altura - 1 }] },
        ]}>
          {carregando
            ? <ActivityIndicator color={p.texto} />
            : <Text style={[estilos.texto, { color: p.texto }]}>{titulo}</Text>}
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  campo: {
    borderWidth: 2,
    borderColor: cores.campoBorda,
    borderRadius: raio.campo,
    paddingHorizontal: espaco.m,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: fontes.textoMedio,
    color: cores.texto,
    backgroundColor: cores.cartao,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none', transitionProperty: 'border-color, box-shadow', transitionDuration: '160ms' } : {}),
  } as object,
  campoFoco: {
    borderColor: cores.primaria,
    ...(Platform.OS === 'web' ? { boxShadow: `0 0 0 4px ${cores.primariaClara}` } : {}),
  } as object,
  base: { borderRadius: raio.pilula, minHeight: 52 },
  macio: (Platform.OS === 'web' ? { transitionProperty: 'transform', transitionDuration: '90ms' } : {}) as object,
  face: { borderRadius: raio.pilula, minHeight: 48, paddingHorizontal: espaco.g, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  // Ocupa a largura toda do botão: em alguns Android a medida do texto sai curta e a última letra ou palavra some.
  texto: { alignSelf: 'stretch', fontFamily: fontes.textoForte, fontSize: 16, letterSpacing: 0.2, textAlign: 'center' },
});
