import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { cores, espaco, fontes } from '../tema';
import { RAPIDOS, situacaoDoTreino } from './treinos-rapidos';

/** Na Escola: os treinos fora das aulas numa lista só, com o ponto em que a pessoa está em cada um. */
export function CartaoTreinosRapidos() {
  const router = useRouter();
  const { token } = useSessao();
  const treinos = useQuery({ queryKey: ['treinos-rapidos', token], queryFn: () => api.treinosRapidos(token!), enabled: !!token });
  if (!token) return null;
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
      {treinos.data?.itens.map((i) => {
        const { icone, nome, explica, rota } = RAPIDOS[i.tipo];
        const sugerido = i.tipo === treinos.data.sugestao;
        const situacao = situacaoDoTreino(i, treinos.data.hoje);
        return (
          <Pressable key={i.tipo} accessibilityRole="link" accessibilityLabel={`${nome}${sugerido ? ', sugestão de agora' : ''}. ${explica} ${situacao}`}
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
      })}
    </Cartao>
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
