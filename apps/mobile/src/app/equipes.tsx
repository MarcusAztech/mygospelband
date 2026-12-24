import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Equipes fixas da escala. Cria-se a partir de um culto ("Salvar esta escala como equipe"). */
export default function TelaEquipes() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const equipes = useQuery({ queryKey: ['equipes', igrejaId], queryFn: () => api.equipes(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarEquipe(token!, igrejaId!, id),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['equipes', igrejaId] }),
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Equipes da escala'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <TicoDiz>{tr('Tem time que sempre toca junto? Monte a escala uma vez, salve como equipe e depois é um toque só.')}</TicoDiz>
      {equipes.isSuccess && equipes.data.itens.length === 0 && (
        <Texto suave>{tr('Nenhuma equipe ainda. Abra um culto, monte a escala e toque em “Salvar esta escala como equipe”.')}</Texto>
      )}
      {(equipes.data?.itens ?? []).map((e) => (
        <Cartao key={e.id} titulo={e.nome} acao={lider ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar a {0}', e.nome)} onPress={() => apagar.mutate(e.id)} style={estilos.apagar}>
            <Text style={estilos.textoApagar}>{tr('Apagar')}</Text>
          </Pressable>
        ) : undefined}>
          {e.itens.map((i) => (
            <View key={`${i.membroId}-${i.funcao}`} style={estilos.linha}>
              <Avatar nome={i.nome} pixel={i.avatar} tamanho={32} />
              <Text style={estilos.texto}>{`${i.nome} · ${tr(i.funcao)}`}</Text>
            </View>
          ))}
        </Cartao>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  texto: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto },
  apagar: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: raio.pilula, backgroundColor: cores.alertaClaro },
  textoApagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 14 },
});
