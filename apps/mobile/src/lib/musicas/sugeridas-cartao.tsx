import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { recadosDaSugestao, sugeridas, textoSugestao } from './dados';

const MOSTRAR = 4;

/** Para a liderança, na tela Hoje: o que a banda pediu para tocar. Sem pedido, o cartão não aparece. */
export function SugeridasNoHoje({ cultos, igrejaId, token }: { cultos: Culto[]; igrejaId: string; token: string }) {
  const router = useRouter();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const pedidas = sugeridas(musicas.data?.itens ?? []);
  if (pedidas.length === 0) return null;
  const agora = new Date();
  const proximo = cultos.filter((c) => c.tipo !== 'ensaio' && new Date(c.data) > agora).sort((a, b) => a.data.localeCompare(b.data))[0];
  return (
    <Cartao titulo={tr('A banda quer tocar')} acao={<Etiqueta>{String(pedidas.length)}</Etiqueta>}>
      {pedidas.slice(0, MOSTRAR).map((m) => {
        const recados = recadosDaSugestao(m.sugestao);
        return (
          <Pressable key={m.id} accessibilityRole="link" accessibilityLabel={`${m.titulo}. ${textoSugestao(m.sugestao)}`} style={estilos.linha}
            onPress={() => router.push({ pathname: '/musica/[id]', params: { id: m.id, igrejaId } })}>
            <View style={{ flex: 1 }}>
              <Texto forte>{m.titulo}</Texto>
              <Texto suave>{textoSugestao(m.sugestao)}</Texto>
              {recados.map((r, n) => <Texto key={n} suave>{r}</Texto>)}
            </View>
            <Text style={estilos.seta}>›</Text>
          </Pressable>
        );
      })}
      {pedidas.length > MOSTRAR && <Texto suave>{tr('E mais {0}. Veja em Músicas, no filtro Sugeridas.', pedidas.length - MOSTRAR)}</Texto>}
      {proximo && (
        <Botao secundario titulo={tr('Montar o próximo repertório')}
          onPress={() => router.push({ pathname: '/culto/[id]', params: { id: proximo.id, igrejaId, aba: 'musicas' } })} />
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
