import { tr } from '@/lib/idioma';
import { fraseDaPausa, type PausaPessoa } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Cartao, Texto } from '../componentes';
import { cores, espaco } from '../tema';

/** Para a liderança, na página do ministério: quem está de pausa e quem entra numa nos próximos 30 dias. Some quando não há ninguém. */
export function PausasDoMinisterio({ ministerioId, igrejaId, token }: { ministerioId: string; igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['pausas', igrejaId, ministerioId], queryFn: () => api.pausasDoMinisterio(token, igrejaId, ministerioId) });
  if (!q.data || (!q.data.agora.length && !q.data.vem.length)) return null;
  const agora = new Date();
  const linha = (p: PausaPessoa) => (
    <Pressable key={`${p.membroId}-${p.de}`} accessibilityRole="button" style={estilos.linha}
      onPress={() => router.push({ pathname: '/membro-ficha', params: { igrejaId, membroId: p.membroId } })}>
      <Avatar nome={p.nome} pixel={p.avatar} tamanho={32} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto forte>{p.nome}</Texto>
        <Texto suave>{fraseDaPausa(p, agora)}</Texto>
      </View>
    </Pressable>
  );
  return (
    <Cartao titulo={tr('De pausa')}>
      {q.data.agora.map(linha)}
      {q.data.vem.length > 0 && <Texto suave>{tr('Nos próximos 30 dias')}</Texto>}
      {q.data.vem.map(linha)}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: cores.campoBorda },
});
