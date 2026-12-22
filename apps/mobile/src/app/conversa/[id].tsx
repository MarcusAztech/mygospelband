import { juntarMensagens, type MensagemConversa } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { marcarLida } from '@/lib/ministerio/conversa-lida';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });

/** Conversa do ministério: só quem é do ministério (e a liderança) lê e escreve. Atualiza sozinha a cada 5 segundos. */
export default function TelaConversa() {
  const params = useLocalSearchParams<{ id: string; igrejaId?: string }>();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const ministerioId = params.id;
  const cliente = useQueryClient();
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const nome = ministerios.data?.itens.find((m) => m.id === ministerioId)?.nome ?? 'Conversa';
  const chave = ['conversa', ministerioId];
  const q = useQuery({
    queryKey: chave, queryFn: () => api.conversa(token!, igrejaId!, ministerioId),
    enabled: !!token && !!igrejaId && !!ministerioId, refetchInterval: 5000,
  });
  // Páginas mais antigas que a pessoa pediu para ver (o polling só traz as últimas 50).
  const [antigas, setAntigas] = useState<MensagemConversa[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [texto, setTexto] = useState('');
  const [apagando, setApagando] = useState<string | null>(null);
  const rolagem = useRef<ScrollViewInstance>(null);
  const itens = useMemo(() => juntarMensagens(antigas, q.data?.itens ?? []), [antigas, q.data]);
  const antes = cursor === undefined ? q.data?.antes ?? null : cursor;
  const ultima = itens.at(-1);

  useEffect(() => { if (ultima) void marcarLida(ministerioId, ultima.criadoEm); }, [ministerioId, ultima?.id]);

  const mais = useMutation({
    mutationFn: () => api.conversa(token!, igrejaId!, ministerioId, { antes: antes! }),
    onSuccess: (r) => { setAntigas((a) => juntarMensagens(a, r.itens)); setCursor(r.antes); },
  });
  const mandar = useMutation({
    mutationFn: () => api.mandarMensagem(token!, igrejaId!, ministerioId, texto.trim()),
    onSuccess: (m) => {
      setTexto('');
      cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, itens: juntarMensagens(v.itens, [m]) } : v);
      void cliente.invalidateQueries({ queryKey: ['conversas', igrejaId] });
      setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 50);
    },
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarMensagem(token!, igrejaId!, id),
    onSuccess: (_r, id) => {
      setApagando(null);
      setAntigas((a) => a.map((m) => m.id === id ? { ...m, texto: null, apagada: true, podeApagar: false } : m));
      void cliente.invalidateQueries({ queryKey: chave });
    },
  });

  return (
    <View style={estilos.tela}>
      <Stack.Screen options={{ headerShown: true, title: nome, headerLeft: () => <BotaoVoltar para="/conversas" /> }} />
      <ScrollView ref={rolagem} contentContainerStyle={estilos.lista}
        onContentSizeChange={() => { if (!mais.isPending) rolagem.current?.scrollToEnd({ animated: false }); }}>
        {q.isPending && <ActivityIndicator color={cores.primaria} />}
        {q.isError && <TicoDiz humor="desconfiado">{q.error.message}</TicoDiz>}
        {antes && <Botao secundario titulo="Ver mensagens anteriores" onPress={() => mais.mutate()} carregando={mais.isPending} />}
        {q.isSuccess && itens.length === 0 && (
          <TicoDiz>{`Conversa nova em folha. Só quem é do ${nome} e a liderança veem o que for escrito aqui.`}</TicoDiz>
        )}
        {itens.map((m, i) => {
          const anterior = itens[i - 1];
          const novoDia = !anterior || dia(anterior.criadoEm) !== dia(m.criadoEm);
          const mesmoAutor = !novoDia && anterior?.autor?.id === m.autor?.id && !anterior?.apagada;
          return (
            <View key={m.id}>
              {novoDia && <Text style={estilos.dia}>{dia(m.criadoEm)}</Text>}
              <View style={[estilos.linha, m.minha && estilos.linhaMinha]}>
                {!m.minha && (mesmoAutor ? <View style={{ width: 30 }} /> : <Avatar nome={m.autor?.nome ?? '?'} pixel={m.autor?.avatar ?? null} tamanho={30} />)}
                <Pressable
                  accessibilityRole={m.podeApagar ? 'button' : undefined}
                  accessibilityLabel={`${m.minha ? 'Você' : m.autor?.nome ?? 'Alguém'}, ${hora(m.criadoEm)}: ${m.apagada ? 'mensagem apagada' : m.texto}`}
                  accessibilityHint={m.podeApagar ? 'Toque para apagar' : undefined}
                  disabled={!m.podeApagar} onPress={() => setApagando(apagando === m.id ? null : m.id)}
                  style={[estilos.balao, m.minha ? estilos.balaoMeu : estilos.balaoOutro]}>
                  {!m.minha && !mesmoAutor && <Text style={estilos.autor}>{m.autor?.nome ?? 'Conta removida'}</Text>}
                  <Text style={[estilos.texto, m.minha && estilos.textoMeu, m.apagada && estilos.apagada]}>
                    {m.apagada ? 'Mensagem apagada' : m.texto}
                  </Text>
                  <Text style={[estilos.hora, m.minha && estilos.horaMinha]}>{hora(m.criadoEm)}</Text>
                </Pressable>
              </View>
              {apagando === m.id && (
                <View style={[estilos.confirmar, m.minha && { justifyContent: 'flex-end' }]}>
                  <Texto>Apagar esta mensagem?</Texto>
                  <Botao variante="ambar" titulo="Apagar" onPress={() => apagar.mutate(m.id)} carregando={apagar.isPending} />
                  <Botao secundario titulo="Não" onPress={() => setApagando(null)} />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      <View style={estilos.escrever}>
        <Campo value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel="Mensagem"
          placeholder="Escreva para o ministério…" style={estilos.campo} />
        <Botao titulo="Enviar" onPress={() => mandar.mutate()} carregando={mandar.isPending} desabilitado={!texto.trim()} />
      </View>
      {mandar.isError && <View style={estilos.erro}><Texto>{mandar.error.message}</Texto></View>}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  lista: { padding: espaco.m, gap: 6, maxWidth: 720, width: '100%', alignSelf: 'center' },
  dia: { alignSelf: 'center', fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, marginVertical: espaco.p, textTransform: 'capitalize' },
  linha: { flexDirection: 'row', alignItems: 'flex-end', gap: espaco.p },
  linhaMinha: { justifyContent: 'flex-end' },
  balao: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: raio.cartao, gap: 2 },
  balaoMeu: { backgroundColor: cores.primaria, borderBottomRightRadius: 4 },
  balaoOutro: { backgroundColor: cores.cartao, borderBottomLeftRadius: 4 },
  autor: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.primariaTexto },
  texto: { fontFamily: fontes.texto, fontSize: 16, lineHeight: 22, color: cores.texto },
  textoMeu: { color: cores.sobrePrimaria },
  apagada: { fontStyle: 'italic', opacity: 0.7 },
  hora: { fontFamily: fontes.textoMedio, fontSize: 11, color: cores.textoSuave, alignSelf: 'flex-end' },
  horaMinha: { color: cores.sobrePrimaria, opacity: 0.8 },
  confirmar: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center', marginTop: 4 },
  escrever: { flexDirection: 'row', gap: espaco.p, alignItems: 'flex-end', padding: espaco.m, borderTopWidth: 1, borderTopColor: cores.campoBorda, backgroundColor: cores.cartao, maxWidth: 720, width: '100%', alignSelf: 'center' },
  campo: { flex: 1, minHeight: 44, maxHeight: 140, textAlignVertical: 'top' },
  erro: { paddingHorizontal: espaco.m, paddingBottom: espaco.p },
});
