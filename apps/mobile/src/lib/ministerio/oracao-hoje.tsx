import { tr } from '@/lib/idioma';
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
    <Cartao titulo={itens.length === 1 ? tr('🙏 Um pedido de oração') : tr('🙏 {0} pedidos de oração', itens.length)}>
      {itens.map((p) => (
        <View key={p.id} style={estilos.item}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Pedido de {0} no {1}. Abrir o ministério', p.autor.nome.split(' ')[0], p.ministerio)}
            onPress={() => router.push({ pathname: '/ministerio/[id]', params: { id: p.ministerioId, igrejaId, aba: 'juntos' } })} style={{ gap: 2 }}>
            <Text style={estilos.quem}>{tr('{0} no {1}', p.autor.nome.split(' ')[0], p.ministerio)}</Text>
            <Text style={estilos.texto} numberOfLines={3}>{p.texto}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Marcar que orei')} disabled={orar.isPending}
            onPress={() => orar.mutate({ ministerioId: p.ministerioId, id: p.id })} style={estilos.orei}>
            <Text style={estilos.oreiTexto}>{p.oraram ? tr('🙏 Orei · {0} já {1}', p.oraram, p.oraram === 1 ? tr('orou') : tr('oraram')) : tr('🙏 Orei')}</Text>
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
