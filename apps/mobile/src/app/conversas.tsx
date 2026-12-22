import { temNovidade } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Tela } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { lidaAte } from '@/lib/ministerio/conversa-lida';
import { quandoFoi } from '@/lib/recados';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** As conversas dos ministérios de que a pessoa faz parte (a liderança vê todas). */
export default function TelaConversas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const router = useRouter();
  const q = useQuery({ queryKey: ['conversas', igrejaId], queryFn: () => api.conversas(token!, igrejaId!), enabled: !!token && !!igrejaId, refetchInterval: 15000 });
  const [lidas, setLidas] = useState<Record<string, string | null>>({});
  const itens = q.data?.itens ?? [];
  useFocusEffect(useCallback(() => {
    void Promise.all(itens.map(async (c) => [c.ministerioId, await lidaAte(c.ministerioId)] as const)).then((pares) => setLidas(Object.fromEntries(pares)));
  }, [q.dataUpdatedAt]));
  const agora = new Date();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Conversas', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {q.isPending && <ActivityIndicator color={cores.primaria} />}
      {q.isError && <TicoDiz humor="desconfiado">{q.error.message}</TicoDiz>}
      {q.isSuccess && itens.length === 0 && <TicoDiz>Você ainda não está em nenhum ministério. Quando entrar, a conversa dele aparece aqui.</TicoDiz>}
      {itens.map((c) => {
        const nova = temNovidade(c.ultima, lidas[c.ministerioId]);
        return (
          <Pressable key={c.ministerioId} accessibilityRole="button"
            accessibilityLabel={`${c.ministerio}${nova ? ', mensagem nova' : ''}`}
            onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: c.ministerioId, igrejaId: igrejaId! } })}
            style={estilos.item}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.nome}>{c.ministerio}</Text>
              <Text style={[estilos.ultima, nova && estilos.ultimaNova]} numberOfLines={1}>
                {c.ultima ? `${c.ultima.autor ? `${c.ultima.autor.split(' ')[0]}: ` : ''}${c.ultima.texto ?? 'mensagem apagada'}` : 'Nenhuma mensagem ainda'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              {c.ultima && <Text style={estilos.quando}>{quandoFoi(c.ultima.criadoEm, agora)}</Text>}
              {nova && <View style={estilos.ponto} />}
            </View>
          </Pressable>
        );
      })}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, padding: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.cartao },
  nome: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto },
  ultima: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
  ultimaNova: { fontFamily: fontes.textoForte, color: cores.texto },
  quando: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  ponto: { width: 12, height: 12, borderRadius: 6, backgroundColor: cores.primaria },
});
