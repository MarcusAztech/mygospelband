import { tr } from '@/lib/idioma';
import { nomeDoEncontro } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { dataBonita } from '@/lib/datas';
import { cores, espaco, fontes } from '@/lib/tema';

/** Faixa no topo da conversa com o próximo encontro do ministério (escala e músicas), para conversar com o contexto à mão. */
export function ProximoNaConversa({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({
    queryKey: ['cultos-ministerio', igrejaId, ministerioId], queryFn: () => api.cultosDoMinisterio(token, igrejaId, ministerioId), staleTime: 60_000,
  });
  const agora = Date.now() - 3 * 3_600_000;
  const proximo = (q.data?.itens ?? []).filter((c) => new Date(c.data).getTime() >= agora)
    .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())[0];
  if (!proximo) return null;
  const pessoas = proximo.escala.filter((e) => e.confirmacao !== 'recusado').length;
  const confirmadas = proximo.escala.filter((e) => e.confirmacao === 'confirmado').length;
  const musicas = proximo.repertorio.length;
  const detalhe = [
    pessoas ? tr('{0}/{1} confirmados', confirmadas, pessoas) : tr('ninguém escalado'),
    musicas ? `${musicas} ${musicas === 1 ? tr('música') : tr('músicas')}` : tr('sem repertório'),
  ].join(' · ');
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={tr('Próximo encontro: {0}, {1}, {2}. Abrir', nomeDoEncontro({ ...proximo, ministerio: null }), dataBonita(proximo.data), detalhe)}
      onPress={() => router.push({ pathname: '/culto/[id]', params: { id: proximo.id, igrejaId } })} style={estilos.faixa}>
      <Text style={{ fontSize: 18 }}>🗓️</Text>
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo} numberOfLines={1}>{`${nomeDoEncontro({ ...proximo, ministerio: null })} · ${dataBonita(proximo.data)}`}</Text>
        <Text style={estilos.detalhe} numberOfLines={1}>{detalhe}</Text>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  faixa: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingHorizontal: espaco.m, paddingVertical: 8, backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.campoBorda, width: '100%', maxWidth: 720, alignSelf: 'center', minHeight: 44 },
  titulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto, textTransform: 'capitalize' },
  detalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  seta: { fontFamily: fontes.textoForte, fontSize: 22, color: cores.textoSuave },
});
