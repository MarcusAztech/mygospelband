import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useRevisaoRapida } from '@/lib/ensino/cartao-revisao';
import { conviteDaRevisao, resultadoDaRevisao } from '@/lib/ensino/revisao-rapida';
import { type ItemDaRodada, RodadaDeAulas } from '@/lib/ensino/rodada-de-aulas';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { BotaoVoltar } from '@/lib/voltar';

/** Um exercício de cada aula vencida, em seguida. */
export default function TelaRevisaoRapida() {
  const router = useRouter();
  const { token } = useSessao();
  const revisao = useRevisaoRapida();
  // A lista muda no servidor a cada nota; a rodada em curso, não.
  const [rodada, setRodada] = useState<ItemDaRodada[] | null>(null);
  const { data } = revisao;
  const convite = data && conviteDaRevisao(data);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Revisão rápida', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && <Cartao titulo="Revisão rápida"><Texto>Entre na sua conta para eu saber o que você já estudou.</Texto><Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} /></Cartao>}
      {!rodada && token && revisao.isPending && <ActivityIndicator />}
      {!rodada && revisao.isError && <Cartao titulo="Revisão rápida"><Aviso>{`Não consegui carregar a revisão. ${revisao.error.message}`}</Aviso><Botao secundario titulo="Tentar de novo" onPress={() => revisao.refetch()} /></Cartao>}
      {!rodada && data && (convite ? (
        <Cartao titulo="Um exercício de cada">
          <Texto>{convite}</Texto>
          <Texto suave>Os assuntos vêm misturados, como no culto. A melhor nota de cada aula não muda.</Texto>
          <Botao titulo="Começar" onPress={() => setRodada(data.itens)} />
        </Cartao>
      ) : (
        <Cartao titulo="Revisão em dia">
          <Texto>Nada acumulado para rever agora. O treino de hoje avisa quando uma aula voltar.</Texto>
          <Botao secundario titulo="Voltar para a Escola" onPress={() => router.replace('/escola')} />
        </Cartao>
      ))}
      {rodada && <RodadaDeAulas itens={rodada} resultado={resultadoDaRevisao} />}
    </Tela>
  );
}
