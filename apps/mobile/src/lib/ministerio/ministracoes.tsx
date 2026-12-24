import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { nomeDoEvento } from '../evento';

/** No Hoje: os próximos encontros em que a pessoa ministra e como está o repertório de cada um. */
export function MinistracoesNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['minhas-ministracoes', igrejaId], queryFn: () => api.minhasMinistracoes(token, igrejaId) });
  const itens = (q.data?.itens ?? []).slice(0, 3);
  if (itens.length === 0) return null;
  const faltam = itens.filter((m) => m.musicas === 0).length;
  return (
    <Cartao titulo={tr('Você ministra')} acao={faltam ? <Etiqueta tom="ambar">{faltam === 1 ? tr('1 sem músicas') : tr('{0} sem músicas', faltam)}</Etiqueta> : undefined}>
      {itens.map((m) => (
        <View key={m.cultoId} style={{ gap: 4 }}>
          <Texto forte>{`${m.tipo !== 'culto' || m.titulo ? `${nomeDoEvento(m)} · ` : ''}${dataBonita(m.data)}`}</Texto>
          <Texto suave>{m.musicas === 0 ? tr('Repertório ainda vazio.') : m.titulos.join(', ')}</Texto>
          <Botao secundario titulo={m.musicas === 0 ? tr('Montar o repertório') : tr('Ver e mudar o repertório')}
            onPress={() => router.push({ pathname: '/culto/[id]', params: { id: m.cultoId, igrejaId } })} />
        </View>
      ))}
    </Cartao>
  );
}
