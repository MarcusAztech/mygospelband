import { tr, LOCALE } from '@/lib/idioma';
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

const VIA: Record<string, string | undefined> = { sistema: 'pelo e-mail', mcp: tr('por assistente') };

function dia(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return tr('Hoje');
  if (d.toDateString() === ontem.toDateString()) return tr('Ontem');
  const t = d.toLocaleDateString(LOCALE, { weekday: 'long', day: '2-digit', month: '2-digit' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const NOME_TIPO: Record<ItemLixeira['tipo'], string> = { culto: tr('Culto'), ensaio: tr('Ensaio'), evento: tr('Evento') };

/** Frase do que voltou, sem esconder o que não deu para trazer. */
function fraseRestaurado(r: Restaurado): string {
  const partes = [r.escalas === 1 ? tr('1 pessoa voltou para a escala') : tr('{0} pessoas voltaram para a escala', r.escalas)];
  if (r.semVolta) partes.push(r.semVolta === 1 ? tr('1 não está mais na igreja') : tr('{0} não estão mais na igreja', r.semVolta));
  if (r.repertorio) partes.push(tr('o repertório também'));
  if (r.avisados) partes.push(r.avisados === 1 ? tr('1 pessoa foi avisada de que não foi cancelado') : tr('{0} pessoas foram avisadas de que não foi cancelado', r.avisados));
  return tr('Voltou! {0}.', partes.join(', '));
}

function fraseMinisterioRestaurado(r: RestauradoMinisterio): string {
  const partes = [r.pessoas === 1 ? tr('1 pessoa voltou') : tr('{0} pessoas voltaram', r.pessoas)];
  if (r.semVolta) partes.push(r.semVolta === 1 ? tr('1 não está mais na igreja') : tr('{0} não estão mais na igreja', r.semVolta));
  if (r.mensagens) partes.push(r.mensagens === 1 ? tr('1 mensagem da conversa') : tr('{0} mensagens da conversa', r.mensagens));
  if (r.encontros) partes.push(r.encontros === 1 ? tr('1 encontro voltou para ele') : tr('{0} encontros voltaram para ele', r.encontros));
  return tr('Ministério de volta! {0}.', partes.join(', '));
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
    <Cartao titulo={tr('Lixeira ({0} dias)', DIAS_LIXEIRA)}>
      <Texto suave>{tr('Encontros e ministérios apagados ficam aqui. Encontro volta com escala, tarefas, roteiro e repertório; ministério volta com as pessoas, lugares fixos e a conversa.')}</Texto>
      {aviso && <Texto>{aviso}</Texto>}
      {itens.map((i) => (
        <View key={i.id} style={estilos.linha}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.frase}>
              <Text style={estilos.quem}>{i.titulo ?? NOME_TIPO[i.tipo]}</Text>
              {` · ${new Date(i.data).toLocaleDateString(LOCALE, { weekday: 'short', day: '2-digit', month: '2-digit' })}${i.ministerio ? ` · ${i.ministerio}` : ''}`}
            </Text>
            <Text style={estilos.hora}>
              {tr('{0} na escala · apagado {1}{2}', i.escalados === 1 ? tr('1 pessoa') : tr('{0} pessoas', i.escalados), dia(i.apagadoEm).toLowerCase(), i.apagadoPor ? tr(' por {0}', i.apagadoPor) : '')}
            </Text>
          </View>
          <Botao secundario titulo={tr('Trazer de volta')} onPress={() => restaurar.mutate(i.id)} carregando={restaurar.isPending && restaurar.variables === i.id} />
        </View>
      ))}
      {ministerios.map((m) => (
        <View key={m.id} style={estilos.linha}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.frase}><Text style={estilos.quem}>{tr('Ministério {0}', m.nome)}</Text></Text>
            <Text style={estilos.hora}>
              {tr('{0} · {1} · apagado {2}{3}', m.pessoas === 1 ? tr('1 pessoa') : tr('{0} pessoas', m.pessoas), m.mensagens === 1 ? tr('1 mensagem') : tr('{0} mensagens', m.mensagens), dia(m.apagadoEm).toLowerCase(), m.apagadoPor ? tr(' por {0}', m.apagadoPor) : '')}
            </Text>
          </View>
          <Botao secundario titulo={tr('Trazer de volta')} onPress={() => restaurarMinisterio.mutate(m.id)} carregando={restaurarMinisterio.isPending && restaurarMinisterio.variables === m.id} />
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
      <Stack.Screen options={{ headerShown: true, title: tr('Histórico'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!carregando && !lider ? (
        <TicoDiz>{tr('O histórico da igreja é só para a liderança.')}</TicoDiz>
      ) : (
        <>
          <TicoDiz>{tr('Tudo que mudou{0}: quem escalou, quem confirmou, quem mexeu no repertório. Sem fofoca, só fatos.', igreja ? tr(' em {0}', igreja.nome) : '')}</TicoDiz>
          {token && igrejaId && lider && <Lixeira token={token} igrejaId={igrejaId} />}
          {Platform.OS === 'web' && lider && token && <Botao secundario titulo={tr('📥 Baixar 90 dias em planilha (Excel)')} onPress={() => void baixar()} />}
          {erroArquivo && <Texto>{erroArquivo}</Texto>}
          {historico.isError && <Texto>{historico.error.message}</Texto>}
          {historico.isSuccess && itens.length === 0 && <Texto suave>{tr('Nada por aqui ainda.')}</Texto>}
          {grupos.map((g) => (
            <Cartao key={g.dia} titulo={g.dia}>
              {g.itens.map((i) => (
                <View key={i.id} style={estilos.linha}>
                  <Avatar nome={i.quem?.nome ?? (i.entidade === 'assinaturas' ? 'App' : '?')} pixel={i.quem?.avatar ?? null} tamanho={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={estilos.frase}>
                      <Text style={estilos.quem}>{i.quem?.nome ?? (i.entidade === 'assinaturas' ? tr('O app') : tr('Conta apagada'))}</Text>{` ${i.frase}`}
                    </Text>
                    <View style={estilos.meta}>
                      <Text style={estilos.hora}>{new Date(i.quando).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}</Text>
                      {VIA[i.via] && i.entidade !== 'assinaturas' && <Etiqueta>{VIA[i.via]!}</Etiqueta>}
                    </View>
                  </View>
                </View>
              ))}
            </Cartao>
          ))}
          {historico.hasNextPage && (
            <Botao secundario titulo={tr('Ver mais antigos')} onPress={() => void historico.fetchNextPage()} carregando={historico.isFetchingNextPage} />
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
