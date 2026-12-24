import { tr } from '@/lib/idioma';
import { IDADE_SEM_RESPONSAVEL, type TrocaComProfessor } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { DizerNascimento, PedirAoResponsavel } from '@/lib/ensino/acesso-professor';
import { useProfessor } from '@/lib/ensino/convite-professor';
import { avisoDoProfessor, fraseRestantes, montarPergunta, sugestoesDePergunta } from '@/lib/ensino/professor';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Conversa com o professor de IA. Fica só nesta tela: sair apaga. */
export default function TelaProfessor() {
  const { aulaId } = useLocalSearchParams<{ aulaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token } = useSessao();
  const professor = useProfessor();
  const aula = useQuery({ queryKey: ['aula', aulaId], queryFn: () => api.aula(aulaId!), enabled: !!aulaId });
  const [texto, setTexto] = useState('');
  const [trocas, setTrocas] = useState<TrocaComProfessor[]>([]);

  const perguntar = useMutation({
    mutationFn: (pergunta: string) => api.perguntarAoProfessor(token!, montarPergunta(pergunta, trocas, aulaId)),
    onSuccess: ({ resposta }, pergunta) => {
      setTrocas((t) => [...t, { pergunta, resposta }]);
      setTexto('');
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['professor'] }),
  });
  const enviar = (pergunta: string) => { if (!perguntar.isPending) perguntar.mutate(pergunta.trim()); };

  const restantes = professor.data?.restantesHoje ?? 0;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Professor de IA'), headerLeft: () => <BotaoVoltar para={aulaId ? `/aula/${aulaId}` : '/escola'} /> }} />
      {!token && (
        <Cartao titulo={tr('Professor de IA')}>
          <Texto>{tr('Entre com seu e-mail para fazer perguntas.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && professor.isPending && <ActivityIndicator />}
      {professor.isError && (
        <>
          <Aviso>{tr('Não consegui abrir o professor. {0}', professor.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => professor.refetch()} />
        </>
      )}
      {professor.data && !professor.data.ligado && <Cartao titulo={tr('Professor de IA')}><Texto>{tr('O professor de IA ainda não está ligado neste servidor.')}</Texto></Cartao>}
      {professor.data?.ligado && professor.data.acesso === 'falta_idade' && (
        <DizerNascimento aoGuardar={(data) => api.informarNascimento(token!, data)}
          porque={tr('Quem tem menos de {0} anos usa o professor de IA com a autorização de um responsável.', IDADE_SEM_RESPONSAVEL)}
          sigilo={tr('A data não aparece para a igreja nem vai para a inteligência artificial.')} />
      )}
      {professor.data?.ligado && professor.data.acesso === 'falta_responsavel' && (
        <PedirAoResponsavel token={token!} conferir={() => void professor.refetch()} conferindo={professor.isFetching} />
      )}
      {professor.data?.ligado && professor.data.acesso === 'liberado' && (
        <>
          <Cartao titulo={aula.data ? tr('Sobre a aula: {0}', aula.data.titulo) : tr('Pergunte sobre música')}>
            <Texto>{avisoDoProfessor(!!aulaId)}</Texto>
          </Cartao>
          {trocas.map((t, i) => (
            <View key={i} style={{ gap: espaco.p }} accessibilityLiveRegion={i === trocas.length - 1 ? 'polite' : 'none'}>
              <Pergunta>{t.pergunta}</Pergunta>
              <Cartao titulo={tr('Professor de IA')}><Text selectable style={estilos.resposta}>{t.resposta}</Text></Cartao>
            </View>
          ))}
          {perguntar.isPending && (
            <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
              <Pergunta>{perguntar.variables}</Pergunta>
              <View style={estilos.pensando}><ActivityIndicator color={cores.primaria} /><Texto suave>{tr('Pensando na resposta. Pode levar alguns segundos.')}</Texto></View>
            </View>
          )}
          {perguntar.isError && <Aviso>{perguntar.error.message}</Aviso>}
          {restantes > 0 && !perguntar.isPending && (
            <>
              {trocas.length === 0 && (
                <View style={{ gap: espaco.p }}>
                  <Texto suave>{tr('Toque numa pergunta ou escreva a sua:')}</Texto>
                  {sugestoesDePergunta(!!aulaId).map((s) => (
                    <Pressable key={s} accessibilityRole="button" onPress={() => enviar(s)} style={({ pressed }) => [estilos.sugestao, pressed && { opacity: 0.7 }]}>
                      <Text style={estilos.textoSugestao}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <Campo value={texto} onChangeText={setTexto} multiline maxLength={500} accessibilityLabel={tr('Sua pergunta')}
                placeholder={trocas.length ? tr('Continue a conversa') : tr('Escreva a sua pergunta')} style={estilos.campo} />
              <Botao titulo={tr('Perguntar')} desabilitado={texto.trim().length < 3} onPress={() => enviar(texto)} />
            </>
          )}
          <Texto suave>{fraseRestantes(restantes)}</Texto>
        </>
      )}
    </Tela>
  );
}

function Pergunta({ children }: { children: string }) {
  return <View style={estilos.pergunta}><Text style={estilos.textoPergunta}>{children}</Text></View>;
}

const estilos = StyleSheet.create({
  campo: { minHeight: 88, textAlignVertical: 'top' },
  pergunta: { alignSelf: 'flex-end', maxWidth: '88%', padding: 12, borderRadius: raio.cartao, borderBottomRightRadius: 6, backgroundColor: cores.primariaFundo },
  textoPergunta: { fontFamily: fontes.textoMedio, fontSize: 15, lineHeight: 21, color: cores.texto },
  resposta: { fontFamily: fontes.textoMedio, fontSize: 16, lineHeight: 24, color: cores.texto },
  pensando: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  sugestao: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  textoSugestao: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
});
