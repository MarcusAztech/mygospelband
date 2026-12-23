import { DIAS_LIXEIRA, type ItemHistorico, type ItemLixeira, type Restaurado, type RestauradoMinisterio } from '@mgb/contratos';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { api, baixarTexto } from '@/lib/api';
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

const NOME_TIPO: Record<ItemLixeira['tipo'], string> = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' };

/** Frase do que voltou, sem esconder o que não deu para trazer. */
function fraseRestaurado(r: Restaurado): string {
  const partes = [r.escalas === 1 ? '1 pessoa voltou para a escala' : `${r.escalas} pessoas voltaram para a escala`];
  if (r.semVolta) partes.push(r.semVolta === 1 ? '1 não está mais na igreja' : `${r.semVolta} não estão mais na igreja`);
  if (r.repertorio) partes.push('o repertório também');
  if (r.avisados) partes.push(r.avisados === 1 ? '1 pessoa foi avisada de que não foi cancelado' : `${r.avisados} pessoas foram avisadas de que não foi cancelado`);
  return `Voltou! ${partes.join(', ')}.`;
}

function fraseMinisterioRestaurado(r: RestauradoMinisterio): string {
  const partes = [r.pessoas === 1 ? '1 pessoa voltou' : `${r.pessoas} pessoas voltaram`];
  if (r.semVolta) partes.push(r.semVolta === 1 ? '1 não está mais na igreja' : `${r.semVolta} não estão mais na igreja`);
  if (r.mensagens) partes.push(r.mensagens === 1 ? '1 mensagem da conversa' : `${r.mensagens} mensagens da conversa`);
  if (r.encontros) partes.push(r.encontros === 1 ? '1 encontro voltou para ele' : `${r.encontros} encontros voltaram para ele`);
  return `Ministério de volta! ${partes.join(', ')}.`;
}

/** Encontros apagados nos últimos 30 dias, com o botão de trazer de volta. */
function Lixeira({ token, igrejaId }: { token: string; igrejaId: string }) {
  const cliente = useQueryClient();
  const lixeira = useQuery({ queryKey: ['lixeira', igrejaId], queryFn: () => api.lixeira(token, igrejaId) });
  const [aviso, setAviso] = useState<string | null>(null);
  const restaurar = useMutation({
    mutationFn: (id: string) => api.restaurarDaLixeira(token, igrejaId, id),
    onSuccess: (r) => {
      setAviso(fraseRestaurado(r));
      void cliente.invalidateQueries({ queryKey: ['lixeira', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['cultos'] });
      void cliente.invalidateQueries({ queryKey: ['historico', igrejaId] });
    },
    onError: (e) => setAviso(e.message),
  });
  const restaurarMinisterio = useMutation({
    mutationFn: (id: string) => api.restaurarMinisterioDaLixeira(token, igrejaId, id),
    onSuccess: (r) => {
      setAviso(fraseMinisterioRestaurado(r));
      void cliente.invalidateQueries({ queryKey: ['lixeira', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['ministerios'] });
      void cliente.invalidateQueries({ queryKey: ['historico', igrejaId] });
    },
    onError: (e) => setAviso(e.message),
  });
  const itens = lixeira.data?.itens ?? [];
  const ministerios = lixeira.data?.ministerios ?? [];
  if (!itens.length && !ministerios.length && !aviso) return null;
  return (
    <Cartao titulo={`Lixeira (${DIAS_LIXEIRA} dias)`}>
      <Texto suave>Encontros e ministérios apagados ficam aqui. Encontro volta com escala, tarefas, roteiro e repertório; ministério volta com as pessoas, lugares fixos e a conversa.</Texto>
      {aviso && <Texto>{aviso}</Texto>}
      {itens.map((i) => (
        <View key={i.id} style={estilos.linha}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.frase}>
              <Text style={estilos.quem}>{i.titulo ?? NOME_TIPO[i.tipo]}</Text>
              {` · ${new Date(i.data).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}${i.ministerio ? ` · ${i.ministerio}` : ''}`}
            </Text>
            <Text style={estilos.hora}>
              {`${i.escalados === 1 ? '1 pessoa' : `${i.escalados} pessoas`} na escala · apagado ${dia(i.apagadoEm).toLowerCase()}${i.apagadoPor ? ` por ${i.apagadoPor}` : ''}`}
            </Text>
          </View>
          <Botao secundario titulo="Trazer de volta" onPress={() => restaurar.mutate(i.id)} carregando={restaurar.isPending && restaurar.variables === i.id} />
        </View>
      ))}
      {ministerios.map((m) => (
        <View key={m.id} style={estilos.linha}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.frase}><Text style={estilos.quem}>{`Ministério ${m.nome}`}</Text></Text>
            <Text style={estilos.hora}>
              {`${m.pessoas === 1 ? '1 pessoa' : `${m.pessoas} pessoas`} · ${m.mensagens === 1 ? '1 mensagem' : `${m.mensagens} mensagens`} · apagado ${dia(m.apagadoEm).toLowerCase()}${m.apagadoPor ? ` por ${m.apagadoPor}` : ''}`}
            </Text>
          </View>
          <Botao secundario titulo="Trazer de volta" onPress={() => restaurarMinisterio.mutate(m.id)} carregando={restaurarMinisterio.isPending && restaurarMinisterio.variables === m.id} />
        </View>
      ))}
    </Cartao>
  );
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
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  /** Só no navegador: baixa os últimos 90 dias numa planilha que abre no Excel. */
  const baixar = async () => {
    setErroArquivo(null);
    try {
      const csv = await baixarTexto(token!, `/v1/igrejas/${igrejaId}/historico/planilha?dias=90`);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'historico-90-dias.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErroArquivo((e as Error).message); }
  };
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
          {token && igrejaId && lider && <Lixeira token={token} igrejaId={igrejaId} />}
          {Platform.OS === 'web' && lider && token && <Botao secundario titulo="📥 Baixar 90 dias em planilha (Excel)" onPress={() => void baixar()} />}
          {erroArquivo && <Texto>{erroArquivo}</Texto>}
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
