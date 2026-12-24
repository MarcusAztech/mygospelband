import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { Aviso } from '@/lib/musicas/campos-musica';
import { listaDaPessoa, musicasPorPessoa } from '@/lib/musicas/versao-de-quem-canta';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** O que cada pessoa canta e em que tom, pelo que já cantou nos encontros e pelas versões com o nome dela. */
export default function MusicasPorPessoa() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const pode = !!token && !!igrejaId;
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pode });
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token!, igrejaId!), enabled: pode });
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const pessoas = useMemo(() => musicasPorPessoa(membros.data?.itens ?? [], musicas.data?.itens ?? []), [membros.data, musicas.data]);
  const pessoa = pessoas.find((p) => p.cantor.id === escolhida) ?? pessoas[0];
  const erro = musicas.isError || membros.isError;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('O que cada um canta'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (pode && !erro && (musicas.isPending || membros.isPending))) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre com a conta da sua igreja para ver as músicas.')}</Texto></Cartao>}
      {erro && <Aviso>{tr('Não consegui carregar as músicas e as pessoas da igreja. Confira a internet e tente de novo.')}</Aviso>}
      {musicas.data && membros.data && !pessoa && (
        <Cartao>
          <Texto>{tr('Ninguém ainda. A pessoa aparece aqui depois de cantar uma música num encontro, ou quando uma versão leva o nome dela.')}</Texto>
        </Cartao>
      )}
      {pessoa && (
        <>
          <Texto suave>{tr('Vale o tom da última vez em que a pessoa cantou. Sem isso, o da versão com o nome dela.')}</Texto>
          <Pilulas opcoes={pessoas.map((p) => ({ valor: p.cantor.id, rotulo: `${p.cantor.nome} (${p.musicas.length})` }))} valor={pessoa.cantor.id} aoEscolher={setEscolhida} />
          <Cartao titulo={pessoa.cantor.nome}>
            {pessoa.musicas.map(({ musica, tom, versao }) => (
              <Pressable key={musica.id} accessibilityRole="link" accessibilityLabel={`${musica.titulo}, ${tom ? tr('tom {0}', tom) : tr('sem tom')}`} style={estilos.linha}
                onPress={() => router.push({ pathname: '/musica/[id]', params: { id: musica.id, igrejaId: igrejaId! } })}>
                <View style={{ flex: 1 }}>
                  <Texto>{musica.titulo}</Texto>
                  {versao && <Texto suave>{tr('Versão {0}', versao.nome)}</Texto>}
                </View>
                <Texto forte>{tom || '–'}</Texto>
              </Pressable>
            ))}
            <Botao secundario titulo={tr('Mandar a lista no WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(listaDaPessoa(pessoa)))} />
          </Cartao>
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 44, paddingVertical: 6 },
});
