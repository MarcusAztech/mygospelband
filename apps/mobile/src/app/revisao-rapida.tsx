import { tr } from '@/lib/idioma';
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
      <Stack.Screen options={{ headerShown: true, title: tr('Revisão rápida'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && <Cartao titulo={tr('Revisão rápida')}><Texto>{tr('Entre na sua conta para eu saber o que você já estudou.')}</Texto><Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} /></Cartao>}
      {!rodada && token && revisao.isPending && <ActivityIndicator />}
      {!rodada && revisao.isError && <Cartao titulo={tr('Revisão rápida')}><Aviso>{tr('Não consegui carregar a revisão. {0}', revisao.error.message)}</Aviso><Botao secundario titulo={tr('Tentar de novo')} onPress={() => revisao.refetch()} /></Cartao>}
      {!rodada && data && (convite ? (
        <Cartao titulo={tr('Um exercício de cada')}>
          <Texto>{convite}</Texto>
          <Texto suave>{tr('Os assuntos vêm misturados, como no culto. A melhor nota de cada aula não muda.')}</Texto>
          <Botao titulo={tr('Começar')} onPress={() => setRodada(data.itens)} />
        </Cartao>
      ) : (
        <Cartao titulo={tr('Revisão em dia')}>
          <Texto>{tr('Nada acumulado para rever agora. O treino de hoje avisa quando uma aula voltar.')}</Texto>
          <Botao secundario titulo={tr('Voltar para a Escola')} onPress={() => router.replace('/escola')} />
        </Cartao>
      ))}
      {rodada && <RodadaDeAulas itens={rodada} resultado={resultadoDaRevisao} />}
    </Tela>
  );
}
