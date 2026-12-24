import { tr } from '@/lib/idioma';
import type { PraticaLivre, Treino } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { RAPIDOS } from './treinos-rapidos';

/** Os treinos rápidos do instrumento, já com a música que a pessoa está treinando. `primeiro` vem na frente, com o porquê. Some quando nenhum serve. */
export function RapidosDaMusica({ treino: { rapidos, instrumento, titulo }, musicaId, cultoId, igrejaId, explica, primeiro }: { treino: Pick<Treino, 'rapidos' | 'instrumento' | 'titulo'>; musicaId: string; cultoId: string; igrejaId: string; explica: string; primeiro?: { tipo: PraticaLivre; motivo: string } | null }) {
  const router = useRouter();
  if (!rapidos.length) return null;
  const emOrdem = primeiro ? [primeiro.tipo, ...rapidos.filter((r) => r !== primeiro.tipo)] : rapidos;
  return (
    <Cartao titulo={tr('Treinos rápidos com esta música')}>
      <Texto suave>{explica}</Texto>
      {emOrdem.map((r) => {
        const motivo = r === primeiro?.tipo ? primeiro.motivo : null;
        const { icone, nome, explica: oQue, rota } = RAPIDOS[r];
        return (
          <Pressable key={r} accessibilityRole="link" accessibilityLabel={tr('{0}, com esta música. {1}{2}', nome, oQue, motivo ? ` ${motivo}` : '')} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
            onPress={() => router.push({ pathname: rota, params: { musicaId, cultoId, igrejaId, instrumento, titulo } })}>
            <Text style={estilos.icone}>{icone}</Text>
            <View style={{ flex: 1 }}>
              <View style={estilos.topo}>
                <Texto forte>{nome}</Texto>
                {motivo && <Etiqueta tom="ambar">{tr('Agora')}</Etiqueta>}
              </View>
              <Texto suave>{oQue}</Texto>
              {motivo && <Texto>{motivo}</Texto>}
            </View>
            <Text style={estilos.seta}>›</Text>
          </Pressable>
        );
      })}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56, borderTopWidth: 1, borderTopColor: cores.campoBorda, paddingVertical: espaco.p },
  topo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espaco.p },
  icone: { fontSize: 24 },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
});
