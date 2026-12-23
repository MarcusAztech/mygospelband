import type { Treino } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { RAPIDOS } from './treinos-rapidos';

/** Os treinos rápidos do instrumento, já com a música que a pessoa está treinando. Some quando nenhum serve. */
export function RapidosDaMusica({ treino: { rapidos, instrumento, titulo }, musicaId, cultoId, igrejaId, explica }: { treino: Pick<Treino, 'rapidos' | 'instrumento' | 'titulo'>; musicaId: string; cultoId: string; igrejaId: string; explica: string }) {
  const router = useRouter();
  if (!rapidos.length) return null;
  return (
    <Cartao titulo="Treinos rápidos com esta música">
      <Texto suave>{explica}</Texto>
      {rapidos.map((r) => {
        const { icone, nome, explica: oQue, rota } = RAPIDOS[r];
        return (
          <Pressable key={r} accessibilityRole="link" accessibilityLabel={`${nome}, com esta música. ${oQue}`} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
            onPress={() => router.push({ pathname: rota, params: { musicaId, cultoId, igrejaId, instrumento, titulo } })}>
            <Text style={estilos.icone}>{icone}</Text>
            <View style={{ flex: 1 }}>
              <Texto forte>{nome}</Texto>
              <Texto suave>{oQue}</Texto>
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
  icone: { fontSize: 24 },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
});
