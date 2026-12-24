import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao } from '@/lib/componentes';
import { cores, espaco, fontes } from '@/lib/tema';
import { enquetesAbertas } from './enquetes-abertas';

/** Na página do ministério: as enquetes abertas da conversa, para ninguém deixar de votar. Some quando não há nenhuma. */
export function EnquetesDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({
    queryKey: ['conversa-enquetes', ministerioId],
    queryFn: () => api.enquetesDaConversa(token, igrejaId, ministerioId),
  });
  const itens = enquetesAbertas(q.data?.itens ?? []);
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={tr('📊 Enquetes abertas')}>
      {itens.map((e) => (
        <View key={e.id} style={estilos.item}>
          <Text style={estilos.pergunta} numberOfLines={2}>{e.pergunta}</Text>
          <Text style={[estilos.linha, !e.votei && estilos.falta]}>{e.linha}</Text>
        </View>
      ))}
      <Botao secundario titulo={tr('Votar na conversa')} onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: ministerioId, igrejaId, enquetes: '1' } })} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: 2 },
  pergunta: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  linha: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  falta: { color: cores.primaria },
});
