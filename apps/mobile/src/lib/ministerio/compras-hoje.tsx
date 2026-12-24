import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { cores, fontes, raio } from '@/lib/tema';

/** No Hoje da liderança: ministérios com pedidos de compra esperando. Tocar abre a aba Recursos do ministério. */
export function ComprasNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['compras-esperando', igrejaId], queryFn: () => api.comprasEsperando(token, igrejaId), refetchInterval: 300000 });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  const total = itens.reduce((s, x) => s + x.esperando, 0);
  return (
    <Cartao titulo={total === 1 ? tr('🛒 Um pedido de compra esperando você') : tr('🛒 {0} pedidos de compra esperando você', total)}>
      {itens.slice(0, 4).map((x) => (
        <Pressable key={x.ministerioId} accessibilityRole="button" accessibilityLabel={tr('{0} no {1}. Abrir a lista de compras', x.esperando, x.ministerio)}
          onPress={() => router.push({ pathname: '/ministerio/[id]', params: { id: x.ministerioId, igrejaId, aba: 'recursos' } })} style={estilos.item}>
          <Text style={estilos.texto}>{`${x.ministerio}: ${x.primeiros.join(', ')}${x.esperando > x.primeiros.length ? tr(' e mais {0}', x.esperando - x.primeiros.length) : ''}`}</Text>
        </Pressable>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { padding: 10, borderRadius: raio.cartao, backgroundColor: cores.fundo, minHeight: 44, justifyContent: 'center' },
  texto: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
});
