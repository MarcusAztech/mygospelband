import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useSessao } from '../sessao';
import { cores, espaco, fontes, raio, sombraCartao } from '../tema';
import { useTreinoDoDia } from './treino-de-hoje';

/** No alto da tela Hoje: a meta do dia, os dias seguidos e as conquistas. Tocar abre Minha prática. */
export function ResumoDaPratica() {
  const router = useRouter();
  const { token } = useSessao();
  const t = useTreinoDoDia().data;
  const conquistas = useQuery({ queryKey: ['conquistas', token], queryFn: () => api.conquistas(token!), enabled: !!token }).data?.itens;
  if (!t || t.precisaNivelar) return null;
  const bateu = t.minutosFeitos >= t.metaMinutos;
  const dias = t.sequencia.atual;
  const blocos = [
    { icone: bateu ? '✅' : '🎯', valor: `${t.minutosFeitos}/${t.metaMinutos}`, rotulo: tr('min hoje') },
    { icone: '🔥', valor: String(dias), rotulo: dias === 1 ? tr('dia seguido') : tr('dias seguidos') },
    ...(conquistas ? [{ icone: '🏆', valor: `${conquistas.filter((c) => c.ganha).length}/${conquistas.length}`, rotulo: tr('conquistas') }] : []),
  ];
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/minha-pratica')} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
      accessibilityLabel={`${blocos.map((b) => `${b.valor} ${b.rotulo}`).join(', ')}. ${tr('Abrir Minha prática')}`}>
      {blocos.map((b) => (
        <View key={b.rotulo} style={estilos.bloco}>
          <Text style={estilos.icone}>{b.icone}</Text>
          <Text style={estilos.valor}>{b.valor}</Text>
          <Text style={estilos.rotulo}>{b.rotulo}</Text>
        </View>
      ))}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.p },
  bloco: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: espaco.p + 2, paddingHorizontal: 4, borderRadius: raio.campo + 4, backgroundColor: cores.cartao, ...sombraCartao },
  icone: { fontSize: 20 },
  valor: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
});
