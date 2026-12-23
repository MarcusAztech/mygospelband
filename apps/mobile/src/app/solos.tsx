import type { ResumoDoSolo } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Aviso } from '@/lib/musicas/campos-musica';
import { duracaoFalada, NIVEL_DO_SOLO } from '@/lib/solo/textos';
import { espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Os solos para ver, ouvir e tocar. Aberto, como as aulas. */
export default function TelaSolos() {
  const solos = useQuery({ queryKey: ['solos'], queryFn: api.solos, staleTime: Infinity });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Solos', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Texto>Escolha um solo, veja onde cada dedo vai e toque junto. O som é criado aqui no aparelho, corda por corda.</Texto>
      {solos.isPending && <ActivityIndicator />}
      {solos.isError && (
        <>
          <Aviso>{`Não consegui carregar os solos. ${solos.error.message}`}</Aviso>
          <Botao secundario titulo="Tentar de novo" onPress={() => solos.refetch()} />
        </>
      )}
      {solos.data?.itens.map((s) => <CartaoSolo key={s.id} solo={s} />)}
    </Tela>
  );
}

function CartaoSolo({ solo: { id, titulo, descricao, credito, nivel, tomFalado, segundos } }: { solo: ResumoDoSolo }) {
  const router = useRouter();
  return (
    <Cartao titulo={titulo}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        <Etiqueta tom="marca">{NIVEL_DO_SOLO[nivel]!}</Etiqueta>
        <Etiqueta>{tomFalado}</Etiqueta>
        <Etiqueta>{duracaoFalada(segundos)}</Etiqueta>
      </View>
      <Texto>{descricao}</Texto>
      <Texto suave>{credito}</Texto>
      <Botao titulo="Abrir o solo" onPress={() => router.push(`/solo/${id}`)} />
    </Cartao>
  );
}
