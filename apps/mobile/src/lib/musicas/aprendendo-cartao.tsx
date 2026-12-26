import { LOCALE, tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { espaco } from '../tema';
import { Acao } from './campos-musica';
import { aprendendo, linkParaOuvir, resumoVersao, tomSugerido, versaoPrincipal } from './dados';

const MOSTRAR = 4;

/** Na aba Ministério, para toda a banda: as músicas novas, com onde ouvir. Sem nenhuma, o cartão não aparece. */
export function AprendendoDaBanda({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const novas = aprendendo(musicas.data?.itens ?? []);
  if (novas.length === 0) return null;
  return (
    <Cartao titulo={tr('A banda está aprendendo')} acao={<Etiqueta tom="ambar">{String(novas.length)}</Etiqueta>}>
      {novas.slice(0, MOSTRAR).map((m) => {
        const v = versaoPrincipal(m);
        const ouvir = linkParaOuvir(m);
        const tom = tomSugerido(m, v);
        const quando = m.uso?.proximaVez && tr('para {0}', new Date(m.uso.proximaVez).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' }));
        const detalhe = [quando, tom && tr('Tom {0}', tom), v && resumoVersao(v)].filter(Boolean).join(' · ');
        return (
          <View key={m.id} style={estilos.linha}>
            <Pressable accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', m.titulo)} style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/musica/[id]', params: { id: m.id, igrejaId } })}>
              <Texto forte>{m.titulo}</Texto>
              {!!detalhe && <Texto suave>{detalhe[0]!.toUpperCase() + detalhe.slice(1)}</Texto>}
            </Pressable>
            {ouvir && <Acao titulo={tr('Ouvir')} rotulo={tr('Ouvir {0}', m.titulo)} aoTocar={() => void Linking.openURL(ouvir.url)} />}
          </View>
        );
      })}
      {novas.length > MOSTRAR && <Texto suave>{tr('E mais {0}. Veja em Músicas, no filtro Aprendendo.', novas.length - MOSTRAR)}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({ linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 } });
