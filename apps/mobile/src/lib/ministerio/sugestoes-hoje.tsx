import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { cores, fontes, raio } from '@/lib/tema';

/** No Hoje da liderança: ministérios com sugestões não lidas na caixinha. Tocar abre a página do ministério. */
export function SugestoesNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['sugestoes-novas', igrejaId], queryFn: () => api.sugestoesNovas(token, igrejaId), refetchInterval: 300000 });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  const total = itens.reduce((s, x) => s + x.naoLidas, 0);
  return (
    <Cartao titulo={total === 1 ? tr('💡 Uma sugestão nova na caixinha') : tr('💡 {0} sugestões novas na caixinha', total)}>
      {itens.slice(0, 4).map((x) => (
        <Pressable key={x.ministerioId} accessibilityRole="button" accessibilityLabel={tr('{0} no {1}. Abrir o ministério', x.naoLidas, x.ministerio)}
          onPress={() => router.push({ pathname: '/ministerio/[id]', params: { id: x.ministerioId, igrejaId, aba: 'juntos' } })} style={estilos.item}>
          <Text style={estilos.texto}>{`${x.ministerio}: ${x.naoLidas} ${x.naoLidas === 1 ? tr('nova') : tr('novas')}`}</Text>
        </Pressable>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { padding: 10, borderRadius: raio.cartao, backgroundColor: cores.fundo, minHeight: 44, justifyContent: 'center' },
  texto: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
});
