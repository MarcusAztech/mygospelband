import { tr } from '@/lib/idioma';
import type { AlertaEquipe } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco } from '../tema';

const ROTULO: Record<AlertaEquipe, { texto: string; tom: 'ambar' | 'neutro' | 'alerta' | 'marca' }> = {
  recusando: { texto: 'recusando', tom: 'alerta' }, faltando: { texto: 'faltando', tom: 'alerta' }, puxado: { texto: 'puxado', tom: 'ambar' }, parado: { texto: 'parado', tom: 'neutro' }, quer_mais: { texto: tr('quer tocar mais'), tom: 'marca' },
};

/** Para a liderança, na página do ministério: quem está parado, recusando, faltando ou puxado demais. Some quando está tudo bem. */
export function CuidarDaEquipe({ ministerioId, igrejaId, token }: { ministerioId: string; igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['cuidado', igrejaId, ministerioId], queryFn: () => api.cuidadoEquipe(token, igrejaId, ministerioId) });
  if (!q.data?.itens.length) return null;
  return (
    <Cartao titulo={tr('Cuidar da equipe')}>
      {q.data.itens.map((p) => (
        <Pressable key={p.membroId} accessibilityRole="button" style={estilos.linha}
          onPress={() => router.push({ pathname: '/membro-ficha', params: { igrejaId, membroId: p.membroId } })}>
          <Avatar nome={p.nome} pixel={p.avatar} tamanho={32} />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto>{p.frase}</Texto>
          </View>
          <Etiqueta tom={ROTULO[p.alerta].tom}>{ROTULO[p.alerta].texto}</Etiqueta>
        </Pressable>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: cores.campoBorda },
});
