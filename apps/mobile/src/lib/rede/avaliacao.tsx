import { type ConviteRede, DIAS_PARA_AVALIAR } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { cores, espaco, fontes } from '../tema';
import { diaDoMes, estrelas, fraseDaReputacao, NOMES_DA_NOTA } from './dados';

/** Cinco estrelas para tocar. */
function EscolherNota({ valor, aoEscolher }: { valor: number; aoEscolher: (n: number) => void }) {
  return (
    <View style={estilos.estrelas} accessibilityRole="radiogroup" accessibilityLabel="Nota de 1 a 5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => aoEscolher(n)} accessibilityRole="radio" aria-checked={valor === n} accessibilityLabel={`${n} de 5: ${NOMES_DA_NOTA[n - 1]}`} style={estilos.alvo}>
          <Text style={[estilos.estrela, n > valor && { color: cores.textoSuave }]}>{n <= valor ? '★' : '☆'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function UmaAvaliacao({ titulo, nota, texto, resposta, nomeResposta }: { titulo: string; nota: number; texto: string; resposta: string | null; nomeResposta: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Texto forte>{titulo}</Texto>
      <Text style={estilos.nota} accessibilityLabel={`${nota} de 5`}>{estrelas(nota)}</Text>
      {!!texto && <Texto>{`“${texto}”`}</Texto>}
      {resposta && <Texto suave>{`${nomeResposta}: ${resposta}`}</Texto>}
    </View>
  );
}

/** Depois de tocar: cada um avalia, e as duas avaliações aparecem juntas. */
export function ComoFoi({ c, token }: { c: ConviteRede; token: string }) {
  const cliente = useQueryClient();
  const [nota, setNota] = useState(0);
  const [texto, setTexto] = useState('');
  const [resposta, setResposta] = useState('');
  const [respondendo, setRespondendo] = useState(false);
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['rede'] });
  const avaliar = useMutation({ mutationFn: () => api.avaliarNaRede(token, c.id, { nota, texto: texto.trim() }), onSuccess: atualizar });
  const responder = useMutation({
    mutationFn: () => api.responderAvaliacaoNaRede(token, c.id, resposta.trim()),
    onSuccess: () => { setRespondendo(false); return atualizar(); },
  });
  const a = c.avaliacao;
  if (!a || (!a.pode && !a.minha && !a.dela)) return null;
  const nome = c.outro.nome.split(' ')[0]!;
  return (
    <Cartao titulo="Como foi?">
      {a.pode && (
        <>
          <Texto>{c.sentido === 'enviado' ? `Como foi tocar com ${nome}? Pense em horário, preparo e jeito de tratar as pessoas.` : `Como foi ser recebido por ${nome}? Pense no combinado, no pagamento e no jeito de tratar as pessoas.`}</Texto>
          <EscolherNota valor={nota} aoEscolher={setNota} />
          {nota > 0 && <Texto forte>{NOMES_DA_NOTA[nota - 1]!}</Texto>}
          <Campo value={texto} onChangeText={setTexto} multiline maxLength={400} accessibilityLabel="Conte como foi" placeholder="Conte como foi (opcional)" />
          <Texto suave>{`${nome} só lê a sua depois de avaliar você, ou quando o prazo acabar, em ${diaDoMes(a.ate)}. Não dá para mudar depois de enviar.`}</Texto>
          <Texto suave>{`A média aparece para todos a partir de 3 pessoas.${c.sentido === 'enviado' ? ' O texto também é lido por quem lidera uma igreja.' : ''}`}</Texto>
          {avaliar.isError && <Aviso>{avaliar.error.message}</Aviso>}
          <Botao titulo="Enviar avaliação" onPress={() => avaliar.mutate()} carregando={avaliar.isPending} desabilitado={nota === 0} />
        </>
      )}
      {a.dela && <UmaAvaliacao titulo={`${nome} avaliou você`} {...a.dela} nomeResposta="Você respondeu" />}
      {a.dela && !a.dela.resposta && !respondendo && <Fila><Acao titulo="Responder" rotulo="Responder à avaliação" aoTocar={() => setRespondendo(true)} /></Fila>}
      {respondendo && (
        <>
          <Rotulo>Sua resposta</Rotulo>
          <Campo value={resposta} onChangeText={setResposta} multiline maxLength={400} accessibilityLabel="Sua resposta" placeholder="A resposta fica junto da avaliação" />
          {responder.isError && <Aviso>{responder.error.message}</Aviso>}
          <Botao titulo="Enviar resposta" onPress={() => responder.mutate()} carregando={responder.isPending} desabilitado={!resposta.trim()} />
          <Fila><Acao titulo="Cancelar" aoTocar={() => setRespondendo(false)} /></Fila>
        </>
      )}
      {a.minha && <UmaAvaliacao titulo={`Você avaliou ${nome}`} {...a.minha} nomeResposta={`${nome} respondeu`} />}
      {a.minha && !a.dela && new Date(a.ate) > new Date() && <Texto suave>{`A avaliação de ${nome} aparece quando ficar pronta. O prazo é de ${DIAS_PARA_AVALIAR} dias, até ${diaDoMes(a.ate)}.`}</Texto>}
    </Cartao>
  );
}

function Lista({ token, usuarioId, minhas }: { token: string; usuarioId: string; minhas: boolean }) {
  const q = useQuery({ queryKey: ['rede', 'avaliacoes', usuarioId, token], queryFn: () => api.avaliacoesNaRede(token, usuarioId) });
  if (q.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  if (q.data.itens.length === 0) return <Texto suave>{minhas ? 'Nenhuma ainda. Elas chegam depois que você tocar ou convidar alguém pela rede.' : 'Nenhuma avaliação ainda.'}</Texto>;
  return (
    <View style={{ gap: espaco.m }}>
      {minhas && q.data.comoMusico && <Texto forte>{fraseDaReputacao(q.data.comoMusico)}</Texto>}
      {q.data.itens.map((i, n) => (
        <UmaAvaliacao key={n} titulo={`${i.igreja ?? (i.comoMusico ? 'Convite particular' : 'Por convidar')} · ${diaDoMes(i.quando)}`} {...i} nomeResposta="Resposta" />
      ))}
    </View>
  );
}

/** Na busca, para quem lidera uma igreja: a média todos veem, os textos só ela. */
export function LerAvaliacoes({ token, usuarioId, nome }: { token: string; usuarioId: string; nome: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Fila><Acao titulo={aberto ? 'Esconder avaliações' : 'Ler avaliações'} rotulo={`${aberto ? 'Esconder' : 'Ler'} avaliações de ${nome}`} aoTocar={() => setAberto(!aberto)} /></Fila>
      {aberto && <Lista token={token} usuarioId={usuarioId} minhas={false} />}
    </>
  );
}

export function MinhasAvaliacoes({ token }: { token: string }) {
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token) });
  if (!eu.data) return null;
  return <Cartao titulo="O que disseram de você"><Lista token={token} usuarioId={eu.data.usuario.id} minhas /></Cartao>;
}

const estilos = StyleSheet.create({
  estrelas: { flexDirection: 'row', gap: 4 },
  alvo: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  estrela: { fontFamily: fontes.texto, fontSize: 34, lineHeight: 40, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 18, lineHeight: 24, color: cores.primariaTexto },
});
