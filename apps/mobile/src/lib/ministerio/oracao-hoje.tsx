import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { cores, espaco, fontes, raio } from '@/lib/tema';

/** No Hoje: pedidos de oração recentes dos meus ministérios em que ainda não marquei "Orei". Dá para marcar aqui mesmo. */
export function OracaoNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const chave = ['oracao-para-mim', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.oracoesParaMim(token, igrejaId), refetchInterval: 300000 });
  const orar = useMutation({
    mutationFn: (v: { ministerioId: string; id: string }) => api.orei(token, igrejaId, v.ministerioId, v.id),
    onSuccess: (_r, v) => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['oracao', v.ministerioId] }); },
  });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={itens.length === 1 ? '🙏 Um pedido de oração' : `🙏 ${itens.length} pedidos de oração`}>
      {itens.map((p) => (
        <View key={p.id} style={estilos.item}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Pedido de ${p.autor.nome.split(' ')[0]} no ${p.ministerio}. Abrir o ministério`}
            onPress={() => router.push({ pathname: '/ministerio/[id]', params: { id: p.ministerioId, igrejaId, aba: 'juntos' } })} style={{ gap: 2 }}>
            <Text style={estilos.quem}>{`${p.autor.nome.split(' ')[0]} no ${p.ministerio}`}</Text>
            <Text style={estilos.texto} numberOfLines={3}>{p.texto}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Marcar que orei" disabled={orar.isPending}
            onPress={() => orar.mutate({ ministerioId: p.ministerioId, id: p.id })} style={estilos.orei}>
            <Text style={estilos.oreiTexto}>{p.oraram ? `🙏 Orei · ${p.oraram} já ${p.oraram === 1 ? 'orou' : 'oraram'}` : '🙏 Orei'}</Text>
          </Pressable>
        </View>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.p, padding: 10, borderRadius: raio.cartao, backgroundColor: cores.fundo },
  quem: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  texto: { fontFamily: fontes.texto, fontSize: 15, lineHeight: 21, color: cores.texto },
  orei: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.primariaFundo },
  oreiTexto: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
});
