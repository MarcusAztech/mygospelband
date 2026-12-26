import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Entrar, OrdemDeEntrada } from './movimento/entrar';
import { Laco } from './movimento/laco';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TicoDiz, type Humor } from './tico';
import { cores, espaco, fontes, raio, sombraCartao } from './tema';

/** Tela com rolagem, fundo de papel e respiro no topo. */
export function Tela({ children, titulo, subtitulo }: { children: ReactNode; titulo?: string; subtitulo?: string }) {
  const margens = useSafeAreaInsets();
  return (
    <ScrollView style={estilos.tela} contentContainerStyle={[estilos.conteudo, { paddingTop: margens.top + espaco.m }]}>
      <OrdemDeEntrada>
        {titulo && (
          <View style={{ gap: 2, marginBottom: espaco.p }}>
            <Text style={estilos.tituloTela} accessibilityRole="header">{titulo}</Text>
            {subtitulo && <Text style={estilos.suave}>{subtitulo}</Text>}
          </View>
        )}
        {children}
      </OrdemDeEntrada>
    </ScrollView>
  );
}

/** Cartão branco sem borda, cantos bem redondos e sombra macia. `destaque` = índigo chapado. */
export function Cartao({ titulo, children, destaque, acao }: {
  titulo?: string;
  children?: ReactNode;
  destaque?: boolean;
  acao?: ReactNode;
}) {
  return (
    <Entrar style={[estilos.cartao, destaque && estilos.destaque]}>
      {destaque && <Laco tipo="flutuar" style={estilos.bolha}>{null}</Laco>}
      {destaque && <Laco tipo="flutuar" style={estilos.bolhaAmbar}>{null}</Laco>}
      {(titulo || acao) && (
        <View style={estilos.cabecalho}>
          {titulo && <Text style={[estilos.titulo, destaque && { color: cores.sobrePrimaria }]} accessibilityRole="header">{titulo}</Text>}
          {acao}
        </View>
      )}
      {children}
    </Entrar>
  );
}

export function Texto({ children, suave, claro, forte }: { children: ReactNode; suave?: boolean; claro?: boolean; forte?: boolean }) {
  return (
    <Text style={[suave ? estilos.suave : estilos.texto, forte && { fontFamily: fontes.textoForte }, claro && { color: suave ? cores.sobrePrimariaSuave : cores.sobrePrimaria }]}>
      {children}
    </Text>
  );
}

/** Etiqueta pequena e redonda (situação da escala, camada da música…). */
export function Etiqueta({ children, tom = 'neutro' }: { children: string; tom?: 'neutro' | 'marca' | 'ambar' | 'alerta' }) {
  const paleta = {
    neutro: { fundo: cores.neutroSuave, texto: cores.textoSuave },
    marca: { fundo: cores.primariaClara, texto: cores.primariaTexto },
    ambar: { fundo: cores.ambarClaro, texto: cores.ambarTexto },
    alerta: { fundo: cores.alertaClaro, texto: cores.alerta },
  }[tom];
  return (
    <View style={[estilos.etiqueta, { backgroundColor: paleta.fundo }]}>
      <Text style={[estilos.textoEtiqueta, { color: paleta.texto }]}>{children}</Text>
    </View>
  );
}

/** Tela que ainda vai ser construída: o Tico avisa a fase e o que vai ter. */
export function EmBreve({ titulo, descricao, fase, fala, humor }: { titulo: string; descricao: string; fase: string; fala?: string; humor?: Humor }) {
  return (
    <Tela titulo={titulo}>
      <Cartao>
        <Texto>{descricao}</Texto>
        <Etiqueta tom="ambar">{fase}</Etiqueta>
      </Cartao>
      {fala && <TicoDiz humor={humor}>{fala}</TicoDiz>}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.m, gap: espaco.m, paddingBottom: espaco.gg, width: '100%', maxWidth: 560, alignSelf: 'center' },
  tituloTela: { fontFamily: fontes.titulo, fontSize: 28, color: cores.texto, letterSpacing: -0.5 },
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: raio.cartao,
    padding: espaco.m + 2,
    gap: espaco.p + 2,
    overflow: 'hidden',
    ...sombraCartao,
  },
  destaque: { backgroundColor: cores.primaria },
  bolha: { position: 'absolute', width: 120, height: 120, borderRadius: 60, right: -30, top: -50, backgroundColor: 'rgba(255,255,255,0.16)' },
  bolhaAmbar: { position: 'absolute', width: 92, height: 92, borderRadius: 46, right: -50, bottom: -20, backgroundColor: 'rgba(242,181,68,0.35)' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p },
  titulo: { fontFamily: fontes.titulo, fontSize: 19, color: cores.texto, flexGrow: 1, flexShrink: 1 },
  texto: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto, lineHeight: 22 },
  suave: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave, lineHeight: 18 },
  etiqueta: { alignSelf: 'flex-start', borderRadius: raio.pilula, paddingHorizontal: 10, paddingVertical: 3 },
  textoEtiqueta: { fontFamily: fontes.textoForte, fontSize: 12 },
});
