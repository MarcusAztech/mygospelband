import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { cores, espaco, fontes, raio } from '@/lib/tema';

/** No Hoje: em cada ministério da pessoa com primeiro passo por fazer, o próximo. Dá para marcar aqui mesmo. */
export function PassosNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const chave = ['meus-passos', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.meusPassos(token, igrejaId) });
  const fiz = useMutation({
    mutationFn: (v: { ministerioId: string; passoId: string }) => api.marcarPasso(token, igrejaId, v.ministerioId, v.passoId, true),
    onSuccess: (_r, v) => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['passos', v.ministerioId] }); },
  });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={tr('👣 Seus primeiros passos')}>
      {itens.map((p) => (
        <View key={p.ministerioId} style={estilos.item}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Primeiros passos no {0}. Abrir o ministério', p.ministerio)}
            onPress={() => router.push({ pathname: '/ministerio/[id]', params: { id: p.ministerioId, igrejaId, aba: 'pessoas' } })} style={{ gap: 2 }}>
            <Text style={estilos.quem}>{tr('{0} · {1} de {2}', p.ministerio, p.feitos, p.total)}</Text>
            <Text style={estilos.texto}>{tr('Próximo: {0}', p.proximo.titulo)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Marcar que fiz: {0}', p.proximo.titulo)} disabled={fiz.isPending}
            onPress={() => fiz.mutate({ ministerioId: p.ministerioId, passoId: p.proximo.id })} style={estilos.fiz}>
            <Text style={estilos.fizTexto}>{tr('✓ Já fiz')}</Text>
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
  fiz: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.primariaFundo },
  fizTexto: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
});
