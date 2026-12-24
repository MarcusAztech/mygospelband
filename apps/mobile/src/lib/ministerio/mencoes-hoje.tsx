import { tr } from '@/lib/idioma';
import { mencoesNaoLidas } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { lidaAte } from '@/lib/ministerio/conversa-lida';
import { cores, espaco, fontes, raio } from '@/lib/tema';

/** No Hoje: quem chamou a pessoa por @nome ou respondeu a ela na conversa e ela ainda não viu (últimos 7 dias). */
export function MencoesNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['mencoes', igrejaId], queryFn: () => api.minhasMencoes(token, igrejaId), refetchInterval: 60000 });
  const [lidas, setLidas] = useState<Record<string, string | null>>({});
  const itens = q.data?.itens ?? [];
  useFocusEffect(useCallback(() => {
    const ids = [...new Set(itens.map((x) => x.ministerioId))];
    void Promise.all(ids.map(async (id) => [id, await lidaAte(id)] as const)).then((pares) => setLidas(Object.fromEntries(pares)));
  }, [q.dataUpdatedAt]));
  const novas = mencoesNaoLidas(itens, lidas, new Date());
  if (novas.length === 0) return null;
  return (
    <Cartao titulo={novas.length === 1 ? tr('Chamaram você na conversa') : tr('Chamaram você na conversa ({0})', novas.length)}>
      {novas.slice(0, 3).map((x) => {
        const quem = x.mensagem.autor?.nome.split(' ')[0] ?? tr('Alguém');
        const acao = x.tipo === 'resposta' ? tr('respondeu você') : tr('chamou você');
        return (
          <Pressable key={x.mensagem.id} accessibilityRole="button" accessibilityLabel={tr('{0} {1} no {2}: {3}', quem, acao, x.ministerio, x.mensagem.texto ?? '')}
            onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.ministerioId, igrejaId } })} style={estilos.item}>
            <Text style={estilos.quem}>{tr('{0} {1} no {2}', quem, acao, x.ministerio)}</Text>
            <Text style={estilos.texto} numberOfLines={2}>{x.mensagem.texto}</Text>
          </Pressable>
        );
      })}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: 2, padding: 10, borderRadius: raio.cartao, backgroundColor: cores.fundo, minHeight: 44 },
  quem: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  texto: { fontFamily: fontes.texto, fontSize: 15, lineHeight: 21, color: cores.texto },
});
