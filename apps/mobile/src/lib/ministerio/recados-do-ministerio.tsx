import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { quandoFoi } from '@/lib/recados';
import { cores, espaco, fontes } from '@/lib/tema';

/** Na página do ministério: os últimos recados do mural deixados só para ele. A liderança deixa um novo daqui. */
export function RecadosDoMinisterio({ igrejaId, ministerioId, token, lider }: { igrejaId: string; ministerioId: string; token: string; lider: boolean }) {
  const router = useRouter();
  const q = useQuery({
    queryKey: ['recados', igrejaId, 'ministerio', ministerioId],
    queryFn: () => api.recados(token, igrejaId, { ministerioId }),
  });
  const itens = (q.data?.itens ?? []).filter((r) => !r.agendadoPara).slice(0, 3);
  if (!lider && itens.length === 0) return null;
  const agora = new Date();
  return (
    <Cartao titulo={tr('Recados para o ministério')}>
      {itens.length === 0 && <Texto suave>{tr('Nenhum recado só para este ministério ainda.')}</Texto>}
      {itens.map((r) => (
        <View key={r.id} style={estilos.item}>
          <Text style={estilos.quem}>{`${r.autor?.nome ?? tr('Liderança')} · ${quandoFoi(r.criadoEm, agora)}${r.lido === false ? tr(' · novo') : ''}`}</Text>
          <Text style={estilos.texto} numberOfLines={3}>{r.texto}</Text>
        </View>
      ))}
      <View style={estilos.acoes}>
        {itens.length > 0 && <Botao secundario titulo={tr('Abrir o mural')} onPress={() => router.push({ pathname: '/recados', params: { igrejaId } })} />}
        {lider && <Botao secundario titulo={tr('Deixar recado para o ministério')} onPress={() => router.push({ pathname: '/recados', params: { igrejaId, ministerioId } })} />}
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: 2 },
  quem: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  texto: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
