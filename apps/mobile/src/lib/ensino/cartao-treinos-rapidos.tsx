import type { TreinosRapidos } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { cores, espaco, fontes } from '../tema';
import { useTreinosRapidos } from './treino-de-hoje';
import { RAPIDOS, separarTreinos, situacaoDoTreino } from './treinos-rapidos';

/** Na Escola: os treinos fora das aulas numa lista só, com o ponto em que a pessoa está em cada um. */
export function CartaoTreinosRapidos() {
  const [abertos, setAbertos] = useState(false);
  const { token } = useSessao();
  const treinos = useTreinosRapidos();
  if (!token) return null;
  const { meus, outros } = separarTreinos(treinos.data?.itens ?? []);
  return (
    <Cartao titulo="Treinos rápidos">
      <Texto suave>Poucos minutos cada, com as músicas da sua igreja quando elas têm cifra.</Texto>
      {treinos.isPending && <ActivityIndicator />}
      {treinos.isError && (
        <>
          <Texto suave>{treinos.error.message}</Texto>
          <Botao secundario titulo="Tentar de novo" onPress={() => treinos.refetch()} />
        </>
      )}
      {treinos.data && meus.map((i) => <Linha key={i.tipo} item={i} treinos={treinos.data} />)}
      {outros.length > 0 && (
        <Botao secundario titulo={abertos ? 'Esconder os outros' : `Ver mais ${outros.length}, de outros instrumentos`} onPress={() => setAbertos(!abertos)} />
      )}
      {treinos.data && abertos && outros.map((i) => <Linha key={i.tipo} item={i} treinos={treinos.data} />)}
    </Cartao>
  );
}

function Linha({ item, treinos: { hoje, sugestao } }: { item: TreinosRapidos['itens'][number]; treinos: TreinosRapidos }) {
  const router = useRouter();
  const { icone, nome, explica, rota } = RAPIDOS[item.tipo];
  const sugerido = item.tipo === sugestao;
  const situacao = situacaoDoTreino(item, hoje);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${nome}${sugerido ? ', sugestão de agora' : ''}. ${explica} ${situacao}`}
      onPress={() => router.push(rota)} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}>
      <Text style={estilos.icone}>{icone}</Text>
      <View style={estilos.meio}>
        <View style={estilos.topo}>
          <Text style={estilos.nome}>{nome}</Text>
          {sugerido && <Etiqueta tom="ambar">Agora</Etiqueta>}
        </View>
        <Texto suave>{explica}</Texto>
        <Text style={estilos.situacao}>{situacao}</Text>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 64, paddingVertical: espaco.p, borderTopWidth: 1, borderTopColor: cores.campoBorda },
  icone: { fontSize: 24, width: 32, textAlign: 'center' },
  meio: { flex: 1, gap: 2 },
  topo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espaco.p },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  situacao: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
});
