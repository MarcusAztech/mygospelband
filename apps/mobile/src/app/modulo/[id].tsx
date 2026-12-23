import { useQueries, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { faltaNoModulo, itensDoModulo, resultadoDoModulo } from '@/lib/ensino/modulo-inteiro';
import { type ItemDaRodada, RodadaDeAulas } from '@/lib/ensino/rodada-de-aulas';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { BotaoVoltar } from '@/lib/voltar';

/** Fechar o módulo: o último exercício de cada aula dele, em seguida. Só para quem já concluiu todas. */
export default function TelaModulo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useSessao();
  const [rodada, setRodada] = useState<ItemDaRodada[] | null>(null);
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const progresso = useQuery({ queryKey: ['progresso'], queryFn: () => api.progresso(token!), enabled: !!token });
  const modulo = trilhas.data?.itens.flatMap((t) => t.modulos).find((m) => m.id === id);
  const falta = modulo && progresso.data ? faltaNoModulo(modulo, progresso.data.aulas) : null;
  const aulas = useQueries({ queries: (falta?.length === 0 ? modulo!.aulas : []).map((a) => ({ queryKey: ['aula', a.id], queryFn: () => api.aula(a.id) })) });
  const abertas = aulas.flatMap((a) => (a.data ? [a.data] : []));
  const consultas = [trilhas, progresso, ...aulas];
  const falhou = consultas.find((q) => q.isError);
  const pronto = falta?.length === 0 && abertas.length === aulas.length;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Fechar o módulo', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && <Cartao titulo="Fechar o módulo"><Texto>Entre na sua conta para eu saber o que você já estudou.</Texto><Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} /></Cartao>}
      {rodada && <RodadaDeAulas itens={rodada} resultado={resultadoDoModulo} />}
      {token && !rodada && (
        falhou ? (
          <Cartao titulo="Fechar o módulo">
            <Aviso>{`Não consegui carregar o módulo. ${falhou.error!.message}`}</Aviso>
            <Botao secundario titulo="Tentar de novo" onPress={() => { for (const q of consultas) if (q.isError) void q.refetch(); }} />
          </Cartao>
        ) : trilhas.data && !modulo ? (
          <Cartao titulo="Fechar o módulo"><Texto>Não achei este módulo.</Texto></Cartao>
        ) : falta?.length ? (
          <Cartao titulo={modulo!.titulo}>
            <Texto>{`Para fechar o módulo, ${falta.length === 1 ? 'falta uma aula' : `faltam ${falta.length} aulas`}.`}</Texto>
            <Botao titulo={`Abrir: ${falta[0]!.titulo}`} onPress={() => router.push(`/aula/${falta[0]!.id}`)} />
          </Cartao>
        ) : pronto ? (
          <Cartao titulo={modulo!.titulo}>
            <Texto>{`${abertas.length} aulas, o último exercício de cada uma, em seguida.`}</Texto>
            <Texto suave>A melhor nota de cada aula não muda. A que escapar volta no seu treino amanhã.</Texto>
            <Botao titulo="Começar" onPress={() => setRodada(itensDoModulo(abertas))} />
          </Cartao>
        ) : <ActivityIndicator />
      )}
    </Tela>
  );
}
