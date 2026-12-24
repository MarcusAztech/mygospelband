import { tr } from '@/lib/idioma';
import { notaDaParte, type ParteMapa, type QuemToca } from '@mgb/contratos';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { espera } from './meus-instrumentos';
import { linkDoTrecho, momentoTexto } from './trechos-do-video';

/** As partes da música na ordem, para ler de relance. Com `meus`, a parte em que a pessoa não toca fica apagada. */
export function MapaEmFila({ mapa, meus = [], video = null }: { mapa: ParteMapa[]; meus?: QuemToca[]; video?: string | null }) {
  if (mapa.length === 0) return null;
  return (
    <View style={estilos.mapa} accessibilityLabel={tr('Mapa da música')}>
      {mapa.map((p, n) => (
        <View key={n} style={[estilos.parte, espera(p, meus) && estilos.espera]}>
          <Text style={estilos.nome}>{p.vezes > 1 ? `${tr(p.parte)} ×${p.vezes}` : tr(p.parte)}</Text>
          {!!notaDaParte(p) && <Text style={estilos.nota}>{notaDaParte(p)}</Text>}
          {video && p.noVideo !== undefined && <OuvirTrecho video={video} parte={tr(p.parte)} segundos={p.noVideo} />}
          {espera(p, meus) && <Text style={estilos.nota}>{tr('Você espera')}</Text>}
        </View>
      ))}
    </View>
  );
}

/** Abre o YouTube no começo da parte. */
export function OuvirTrecho({ video, parte, segundos }: { video: string; parte: string; segundos: number }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={tr('Ouvir {0} no vídeo, em {1}', parte, momentoTexto(segundos))} hitSlop={8} style={estilos.trecho}
      onPress={() => void Linking.openURL(linkDoTrecho(video, segundos))}>
      <Text style={estilos.nome}>{`▶ ${momentoTexto(segundos)}`}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  mapa: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  parte: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: cores.primariaFundo, maxWidth: '100%' },
  trecho: { minHeight: 32, justifyContent: 'center' },
  espera: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: cores.campoBorda },
  nome: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
});
