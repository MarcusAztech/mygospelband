import type { ItemHistorico } from '@mgb/contratos';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const VIA: Record<string, string | undefined> = { sistema: 'pelo e-mail', mcp: 'por assistente' };

function dia(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return 'Hoje';
  if (d.toDateString() === ontem.toDateString()) return 'Ontem';
  const t = d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Quem fez o quê na igreja (auditoria), em frases, do mais novo para o mais velho. Só liderança. */
export default function TelaHistorico() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, igreja, lider, carregando } = useIgreja(params.igrejaId);
  const historico = useInfiniteQuery({
    queryKey: ['historico', igrejaId],
    queryFn: ({ pageParam }) => api.historico(token!, igrejaId!, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.proximo,
    enabled: !!token && !!igrejaId && lider,
  });
  const itens = historico.data?.pages.flatMap((p) => p.itens) ?? [];
  const grupos: { dia: string; itens: ItemHistorico[] }[] = [];
  for (const i of itens) {
    const d = dia(i.quando);
    if (grupos.at(-1)?.dia !== d) grupos.push({ dia: d, itens: [] });
    grupos.at(-1)!.itens.push(i);
  }

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Histórico', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!carregando && !lider ? (
        <TicoDiz>O histórico da igreja é só para a liderança.</TicoDiz>
      ) : (
        <>
          <TicoDiz>{`Tudo que mudou${igreja ? ` em ${igreja.nome}` : ''}: quem escalou, quem confirmou, quem mexeu no repertório. Sem fofoca, só fatos.`}</TicoDiz>
          {historico.isError && <Texto>{historico.error.message}</Texto>}
          {historico.isSuccess && itens.length === 0 && <Texto suave>Nada por aqui ainda.</Texto>}
          {grupos.map((g) => (
            <Cartao key={g.dia} titulo={g.dia}>
              {g.itens.map((i) => (
                <View key={i.id} style={estilos.linha}>
                  <Avatar nome={i.quem?.nome ?? (i.entidade === 'assinaturas' ? 'App' : '?')} pixel={i.quem?.avatar ?? null} tamanho={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={estilos.frase}>
                      <Text style={estilos.quem}>{i.quem?.nome ?? (i.entidade === 'assinaturas' ? 'O app' : 'Conta apagada')}</Text>{` ${i.frase}`}
                    </Text>
                    <View style={estilos.meta}>
                      <Text style={estilos.hora}>{new Date(i.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
                      {VIA[i.via] && i.entidade !== 'assinaturas' && <Etiqueta>{VIA[i.via]!}</Etiqueta>}
                    </View>
                  </View>
                </View>
              ))}
            </Cartao>
          ))}
          {historico.hasNextPage && (
            <Botao secundario titulo="Ver mais antigos" onPress={() => void historico.fetchNextPage()} carregando={historico.isFetchingNextPage} />
          )}
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.p },
  frase: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto, lineHeight: 21 },
  quem: { fontFamily: fontes.textoForte },
  meta: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  hora: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
