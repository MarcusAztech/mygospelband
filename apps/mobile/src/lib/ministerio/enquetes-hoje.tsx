import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { cores, fontes, raio } from '@/lib/tema';
import { quandoFecha } from './enquetes-abertas';

/** No Hoje: enquetes da conversa (últimos 14 dias, abertas) esperando o voto da pessoa. As que fecham antes vêm primeiro, com o prazo. */
export function EnquetesNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['enquetes-sem-voto', igrejaId], queryFn: () => api.enquetesSemMeuVoto(token, igrejaId), refetchInterval: 120000 });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={itens.length === 1 ? tr('📊 Uma enquete espera o seu voto') : tr('📊 {0} enquetes esperam o seu voto', itens.length)}>
      {itens.slice(0, 3).map((x) => {
        const quem = x.autor?.split(' ')[0] ?? tr('Alguém');
        return (
          <Pressable key={x.mensagemId} accessibilityRole="button" accessibilityLabel={tr('Enquete de {0} no {1}: {2}', quem, x.ministerio, x.pergunta)}
            onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.ministerioId, igrejaId, enquetes: '1' } })} style={estilos.item}>
            <Text style={estilos.quem}>{tr('{0} perguntou no {1}{2}', quem, x.ministerio, x.votantes ? tr(' · {0} já {1}', x.votantes, x.votantes === 1 ? tr('votou') : tr('votaram')) : '')}</Text>
            <Text style={estilos.texto} numberOfLines={2}>{x.pergunta}</Text>
            {x.encerraEm && <Text style={estilos.prazo}>{`⏳ ${quandoFecha(x.encerraEm)}`}</Text>}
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
  dica: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  prazo: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.ambarTexto },
});

/** No Hoje: as enquetes que a pessoa fez e que fecharam (últimos 3 dias), com o resultado. Tocar abre a conversa para contar. */
export function MinhasEnquetesFechadas({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['enquetes-fechadas', igrejaId], queryFn: () => api.minhasEnquetesFechadas(token, igrejaId) });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={itens.length === 1 ? tr('📊 Sua enquete fechou') : tr('📊 {0} enquetes suas fecharam', itens.length)}>
      {itens.slice(0, 3).map((x) => (
        <Pressable key={x.mensagemId} accessibilityRole="button" accessibilityLabel={tr('Enquete no {0}: {1}. {2}', x.ministerio, x.pergunta, x.resultado)}
          onPress={() => router.push({ pathname: '/conversa/[id]', params: { id: x.ministerioId, igrejaId, enquetes: '1' } })} style={estilos.item}>
          <Text style={estilos.quem}>{tr('No {0} · {1} {2}', x.ministerio, x.votantes, x.votantes === 1 ? tr('pessoa votou') : tr('pessoas votaram'))}</Text>
          <Text style={estilos.texto} numberOfLines={2}>{x.pergunta}</Text>
          <Text style={estilos.texto} numberOfLines={3}>{x.resultado}</Text>
        </Pressable>
      ))}
      <Text style={estilos.dica}>{tr('Abra a conversa e toque em "Contar o resultado na conversa" para avisar a equipe.')}</Text>
    </Cartao>
  );
}
