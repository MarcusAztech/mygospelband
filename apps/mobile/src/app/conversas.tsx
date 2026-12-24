import { tr } from '@/lib/idioma';
import { temNovidade } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  const mencoes = useQuery({ queryKey: ['mencoes', igrejaId], queryFn: () => api.minhasMencoes(token!, igrejaId!), enabled: !!token && !!igrejaId, refetchInterval: 30000 });
  const salvas = useQuery({ queryKey: ['salvas', igrejaId], queryFn: () => api.minhasSalvas(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const cliente = useQueryClient();
  const tirar = useMutation({
    mutationFn: (id: string) => api.salvarMensagem(token!, igrejaId!, id, false),
    onSuccess: () => { void cliente.invalidateQueries({ queryKey: ['salvas', igrejaId] }); void cliente.invalidateQueries({ queryKey: ['conversa'] }); },
  });
  const [lidas, setLidas] = useState<Record<string, string | null>>({});
  const itens = q.data?.itens ?? [];
  useFocusEffect(useCallback(() => {
    void Promise.all(itens.map(async (c) => [c.ministerioId, await lidaAte(c.ministerioId)] as const)).then((pares) => setLidas(Object.fromEntries(pares)));
  }, [q.dataUpdatedAt]));
  const agora = new Date();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Conversas'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {q.isPending && <ActivityIndicator color={cores.primaria} />}
      {q.isError && <TicoDiz humor="desconfiado">{q.error.message}</TicoDiz>}
      {q.isSuccess && itens.length === 0 && <TicoDiz>{tr('Você ainda não está em nenhum ministério. Quando entrar, a conversa dele aparece aqui.')}</TicoDiz>}
      {(mencoes.data?.itens.length ?? 0) > 0 && (
        <View style={{ gap: espaco.p }}>
          <Text style={estilos.secao}>{tr('Chamaram ou responderam você')}</Text>
          {mencoes.data!.itens.slice(0, 5).map((x) => (
            <Pressable key={x.mensagem.id} accessibilityRole="button"
              accessibilityLabel={tr('{0} {1} no {2}: {3}', x.mensagem.autor?.nome ?? tr('Alguém'), x.tipo === 'resposta' ? tr('respondeu você') : tr('chamou você'), x.ministerio, x.mensagem.texto)}
              onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.ministerioId, igrejaId: igrejaId! } })}
              style={estilos.item}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.ultima}>{tr('{0}{1} no {2}', x.tipo === 'resposta' ? '↩ ' : '', x.mensagem.autor?.nome.split(' ')[0] ?? tr('Alguém'), x.ministerio)}</Text>
                <Text style={estilos.ultimaNova} numberOfLines={2}>{x.mensagem.texto}</Text>
              </View>
              <Text style={estilos.quando}>{quandoFoi(x.mensagem.criadoEm, agora)}</Text>
            </Pressable>
          ))}
          <Text style={estilos.secao}>{tr('Conversas')}</Text>
        </View>
      )}
      {itens.map((c) => {
        const nova = temNovidade(c.ultima, lidas[c.ministerioId]);
        return (
          <Pressable key={c.ministerioId} accessibilityRole="button"
            accessibilityLabel={`${c.ministerio}${nova ? tr(', mensagem nova') : ''}`}
            onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: c.ministerioId, igrejaId: igrejaId! } })}
            style={estilos.item}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.nome}>{c.ministerio}</Text>
              <Text style={[estilos.ultima, nova && estilos.ultimaNova]} numberOfLines={1}>
                {c.ultima ? `${c.ultima.autor ? `${c.ultima.autor.split(' ')[0]}: ` : ''}${c.ultima.texto ?? tr('mensagem apagada')}` : tr('Nenhuma mensagem ainda')}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              {c.ultima && <Text style={estilos.quando}>{quandoFoi(c.ultima.criadoEm, agora)}</Text>}
              {nova && <View style={estilos.ponto} />}
            </View>
          </Pressable>
        );
      })}
      {(salvas.data?.itens.length ?? 0) > 0 && (
        <View style={{ gap: espaco.p }}>
          <Text style={estilos.secao}>{tr('🔖 Mensagens que você guardou')}</Text>
          {salvas.data!.itens.map((x) => (
            <View key={x.mensagem.id} style={estilos.item}>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Guardada do {0}: {1}', x.ministerio, x.mensagem.texto)} style={{ flex: 1, gap: 2 }}
                onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.ministerioId, igrejaId: igrejaId! } })}>
                <Text style={estilos.ultima}>{tr('{0} no {1} · {2}', x.mensagem.autor?.nome.split(' ')[0] ?? tr('Alguém'), x.ministerio, quandoFoi(x.mensagem.criadoEm, agora))}</Text>
                <Text style={estilos.ultimaNova} numberOfLines={4}>{x.mensagem.texto}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Tirar dos guardados')} disabled={tirar.isPending} onPress={() => tirar.mutate(x.mensagem.id)}
                style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={estilos.quando}>{tr('Tirar')}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, padding: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.cartao },
  nome: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto },
  secao: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  ultima: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
  ultimaNova: { fontFamily: fontes.textoForte, color: cores.texto },
  quando: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  ponto: { width: 12, height: 12, borderRadius: 6, backgroundColor: cores.primaria },
});
