import { tr } from '@/lib/idioma';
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
    <View style={estilos.estrelas} accessibilityRole="radiogroup" accessibilityLabel={tr('Nota de 1 a 5')}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => aoEscolher(n)} accessibilityRole="radio" aria-checked={valor === n} accessibilityLabel={tr('{0} de 5: {1}', n, NOMES_DA_NOTA[n - 1])} style={estilos.alvo}>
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
      <Text style={estilos.nota} accessibilityLabel={tr('{0} de 5', nota)}>{estrelas(nota)}</Text>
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
    <Cartao titulo={tr('Como foi?')}>
      {a.pode && (
        <>
          <Texto>{c.sentido === 'enviado' ? tr('Como foi tocar com {0}? Pense em horário, preparo e jeito de tratar as pessoas.', nome) : tr('Como foi ser recebido por {0}? Pense no combinado, no pagamento e no jeito de tratar as pessoas.', nome)}</Texto>
          <EscolherNota valor={nota} aoEscolher={setNota} />
          {nota > 0 && <Texto forte>{NOMES_DA_NOTA[nota - 1]!}</Texto>}
          <Campo value={texto} onChangeText={setTexto} multiline maxLength={400} accessibilityLabel={tr('Conte como foi')} placeholder={tr('Conte como foi (opcional)')} />
          <Texto suave>{tr('{0} só lê a sua depois de avaliar você, ou quando o prazo acabar, em {1}. Não dá para mudar depois de enviar.', nome, diaDoMes(a.ate))}</Texto>
          <Texto suave>{tr('A média aparece para todos a partir de 3 pessoas.{0}', c.sentido === 'enviado' ? tr(' O texto também é lido por quem lidera uma igreja.') : '')}</Texto>
          {avaliar.isError && <Aviso>{avaliar.error.message}</Aviso>}
          <Botao titulo={tr('Enviar avaliação')} onPress={() => avaliar.mutate()} carregando={avaliar.isPending} desabilitado={nota === 0} />
        </>
      )}
      {a.dela && <UmaAvaliacao titulo={tr('{0} avaliou você', nome)} {...a.dela} nomeResposta={tr('Você respondeu')} />}
      {a.dela && !a.dela.resposta && !respondendo && <Fila><Acao titulo={tr('Responder')} rotulo={tr('Responder à avaliação')} aoTocar={() => setRespondendo(true)} /></Fila>}
      {respondendo && (
        <>
          <Rotulo>{tr('Sua resposta')}</Rotulo>
          <Campo value={resposta} onChangeText={setResposta} multiline maxLength={400} accessibilityLabel={tr('Sua resposta')} placeholder={tr('A resposta fica junto da avaliação')} />
          {responder.isError && <Aviso>{responder.error.message}</Aviso>}
          <Botao titulo={tr('Enviar resposta')} onPress={() => responder.mutate()} carregando={responder.isPending} desabilitado={!resposta.trim()} />
          <Fila><Acao titulo={tr('Cancelar')} aoTocar={() => setRespondendo(false)} /></Fila>
        </>
      )}
      {a.minha && <UmaAvaliacao titulo={tr('Você avaliou {0}', nome)} {...a.minha} nomeResposta={`${nome} respondeu`} />}
      {a.minha && !a.dela && new Date(a.ate) > new Date() && <Texto suave>{tr('A avaliação de {0} aparece quando ficar pronta. O prazo é de {1} dias, até {2}.', nome, DIAS_PARA_AVALIAR, diaDoMes(a.ate))}</Texto>}
    </Cartao>
  );
}

function Lista({ token, usuarioId, minhas }: { token: string; usuarioId: string; minhas: boolean }) {
  const q = useQuery({ queryKey: ['rede', 'avaliacoes', usuarioId, token], queryFn: () => api.avaliacoesNaRede(token, usuarioId) });
  if (q.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  if (q.data.itens.length === 0) return <Texto suave>{minhas ? tr('Nenhuma ainda. Elas chegam depois que você tocar ou convidar alguém pela rede.') : tr('Nenhuma avaliação ainda.')}</Texto>;
  return (
    <View style={{ gap: espaco.m }}>
      {minhas && q.data.comoMusico && <Texto forte>{fraseDaReputacao(q.data.comoMusico)}</Texto>}
      {q.data.itens.map((i, n) => (
        <UmaAvaliacao key={n} titulo={`${i.igreja ?? (i.comoMusico ? tr('Convite particular') : tr('Por convidar'))} · ${diaDoMes(i.quando)}`} {...i} nomeResposta={tr('Resposta')} />
      ))}
    </View>
  );
}

/** Na busca, para quem lidera uma igreja: a média todos veem, os textos só ela. */
export function LerAvaliacoes({ token, usuarioId, nome }: { token: string; usuarioId: string; nome: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Fila><Acao titulo={aberto ? tr('Esconder avaliações') : tr('Ler avaliações')} rotulo={tr('{0} avaliações de {1}', aberto ? tr('Esconder') : tr('Ler'), nome)} aoTocar={() => setAberto(!aberto)} /></Fila>
      {aberto && <Lista token={token} usuarioId={usuarioId} minhas={false} />}
    </>
  );
}

export function MinhasAvaliacoes({ token }: { token: string }) {
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token) });
  if (!eu.data) return null;
  return <Cartao titulo={tr('O que disseram de você')}><Lista token={token} usuarioId={eu.data.usuario.id} minhas /></Cartao>;
}

const estilos = StyleSheet.create({
  estrelas: { flexDirection: 'row', gap: 4 },
  alvo: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  estrela: { fontFamily: fontes.texto, fontSize: 34, lineHeight: 40, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 18, lineHeight: 24, color: cores.primariaTexto },
});
