import { tr, LOCALE } from '@/lib/idioma';
import { type ConviteAberto, type ConviteRede, fraseDoValor, lerReais, MAX_CACHE_CENTAVOS, nomeDaCidade, type PerfilDoConvite, reais, type ResponderConviteRede } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { linkWhatsapp } from '@/lib/ministerio/escala';
import { Acao, Aviso, Fila, Rotulo } from '@/lib/musicas/campos-musica';
import { ComoFoi } from '@/lib/rede/avaliacao';
import { fraseDaReputacao, fraseDaVez, recursos, situacaoDoConvite } from '@/lib/rede/dados';
import { BloquearOuDenunciar } from '@/lib/rede/seguranca';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Um convite para tocar: o combinado, a resposta e a conversa entre as duas pessoas. Atualiza sozinho a cada 5 segundos. */
export default function TelaConvite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token, carregando } = useSessao();
  const q = useQuery({
    queryKey: ['rede', 'convite', id, token], queryFn: () => api.conviteDaRede(token!, id), enabled: !!token,
    refetchInterval: (c) => (c.state.data?.convite.podeConversar ? 5000 : false),
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Convite para tocar'), headerLeft: () => <BotaoVoltar para="/rede?aba=convites" /> }} />
      {(carregando || (!!token && q.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !token && <Cartao><Texto>{tr('Entre com a conta que recebeu o convite.')}</Texto><Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} /></Cartao>}
      {q.isError && !q.data && <Aviso>{q.error.message}</Aviso>}
      {q.data && (
        <>
          <Combinado c={q.data.convite} token={token!} />
          {q.data.perfil && <QuemE p={q.data.perfil} />}
          <ComoFoi c={q.data.convite} token={token!} />
          <Conversa aberto={q.data} token={token!} />
          <BloquearOuDenunciar token={token!} usuarioId={q.data.convite.outro.usuarioId} nome={q.data.convite.outro.nome} conviteId={id} />
        </>
      )}
    </Tela>
  );
}

/** Para quem chamou decidir: o que a pessoa conta de si no perfil. */
function QuemE({ p }: { p: PerfilDoConvite }) {
  return (
    <Cartao titulo={tr('Quem é')}>
      <Texto>{`${p.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i]).join(', ')} · ${nomeDaCidade(p.cidade)}`}</Texto>
      {recursos(p) && <Texto suave>{recursos(p)!}</Texto>}
      {!!p.sobre && <Texto>{p.sobre}</Texto>}
      {p.video && <Fila><Acao titulo={tr('▶ Ver tocando')} aoTocar={() => void Linking.openURL(p.video!)} /></Fila>}
    </Cartao>
  );
}

function Combinado({ c, token }: { c: ConviteRede; token: string }) {
  const cliente = useQueryClient();
  const [propondo, setPropondo] = useState(false);
  const [valor, setValor] = useState('');
  const [saindo, setSaindo] = useState<'recusar' | 'cancelar' | null>(null);
  const [motivo, setMotivo] = useState('');
  const responder = useMutation({
    mutationFn: (corpo: ResponderConviteRede) => api.responderNaRede(token, c.id, corpo),
    onSuccess: () => { setPropondo(false); setSaindo(null); },
    // No erro também: o valor pode ter mudado enquanto a pessoa lia.
    onSettled: () => Promise.all([cliente.invalidateQueries({ queryKey: ['rede'] }), cliente.invalidateQueries({ queryKey: ['cultos'] })]),
  });
  const s = situacaoDoConvite(c);
  const vez = fraseDaVez(c, c.outro.nome);
  const centavos = lerReais(valor);
  const podeCancelar = new Date(c.quando) > new Date() && (c.situacao === 'aceito' || (c.situacao === 'aberto' && c.sentido === 'enviado' && !c.minhaVez));
  return (
    <Cartao>
      <View style={estilos.topo}>
        <Avatar nome={c.outro.nome} pixel={c.outro.avatar} tamanho={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto forte>{c.outro.nome}</Texto>
          {c.igreja && <Texto suave>{c.sentido === 'enviado' ? tr('{0} da {1}', c.vagaId ? tr('Vaga') : tr('Convite'), c.igreja) : c.igreja}</Texto>}
          {c.outro.reputacao && <Texto forte>{fraseDaReputacao(c.outro.reputacao)}</Texto>}
          <Etiqueta tom={s.tom}>{s.rotulo}</Etiqueta>
        </View>
      </View>
      <Texto forte>{`${tr(FUNCAO_DO_INSTRUMENTO[c.instrumento])} · ${dataBonita(c.quando)}`}</Texto>
      {!!c.local && <Texto>{`📍 ${c.local}`}</Texto>}
      <Texto>{`💰 ${fraseDoValor(c.valorCentavos)}`}</Texto>
      {c.pedeVeiculo && <Texto>{tr('🚗 Precisa ir de carro ou moto própria')}</Texto>}
      {c.pedeInstrumento && <Texto>{tr('🎒 Precisa levar o instrumento')}</Texto>}
      {!!c.detalhes && <Texto>{`“${c.detalhes}”`}</Texto>}
      {c.motivo && <Texto>{tr('Motivo: {0}', c.motivo)}</Texto>}
      {vez && <Texto forte>{vez}</Texto>}
      {c.valorCentavos !== null && <Texto suave>{tr('O cachê é pago direto entre vocês, na hora que combinarem. O app não recebe nem guarda esse dinheiro.')}</Texto>}
      {c.taxa && c.situacao !== 'cancelado' && c.situacao !== 'recusado' && (
        <Texto suave>{tr('A taxa do app para quem contrata seria de {0}. {1}', reais(c.taxa.centavos), c.taxa.cobrada ? '' : tr('Ela ainda não é cobrada.')).trim()}</Texto>
      )}
      {responder.isError && <Aviso>{responder.error.message}</Aviso>}

      {c.situacao === 'aberto' && c.minhaVez && !propondo && !saindo && (
        <>
          <Botao titulo={c.valorCentavos === null ? tr('Aceitar como voluntário') : tr('Aceitar por {0}', reais(c.valorCentavos))}
            onPress={() => responder.mutate({ acao: 'aceitar', valorCentavos: c.valorCentavos })} carregando={responder.isPending} />
          <Fila>
            <Acao titulo={tr('Propor outro valor')} aoTocar={() => setPropondo(true)} />
            <Acao titulo={c.sentido === 'enviado' ? tr('Recusar') : tr('Não posso')} aoTocar={() => setSaindo('recusar')} />
          </Fila>
        </>
      )}
      {propondo && (
        <>
          <Rotulo>{tr('Qual valor em reais?')}</Rotulo>
          <Campo value={valor} onChangeText={setValor} keyboardType="numbers-and-punctuation" placeholder="200" accessibilityLabel={tr('Valor em reais')} maxLength={10} autoFocus />
          <Botao titulo={tr('Mandar proposta')} onPress={() => responder.mutate({ acao: 'propor', valorCentavos: centavos! })} carregando={responder.isPending}
            desabilitado={centavos === null || centavos < 100 || centavos > MAX_CACHE_CENTAVOS} />
          <Fila><Acao titulo={tr('Voltar')} aoTocar={() => setPropondo(false)} /></Fila>
        </>
      )}
      {saindo && (
        <>
          <Rotulo>{saindo === 'recusar' ? tr('Quer dizer o motivo? (opcional)') : tr('Por que vai cancelar? (opcional)')}</Rotulo>
          <Campo value={motivo} onChangeText={setMotivo} maxLength={200} accessibilityLabel={tr('Motivo')} placeholder={tr('Já tenho compromisso nesse dia')} />
          <Botao variante="ambar" titulo={saindo === 'recusar' ? (c.minhaVez ? tr('Recusar') : tr('Desistir do convite')) : tr('Cancelar convite')}
            onPress={() => responder.mutate({ acao: saindo, motivo: motivo.trim() || undefined })} carregando={responder.isPending} />
          <Fila><Acao titulo={tr('Voltar')} aoTocar={() => setSaindo(null)} /></Fila>
        </>
      )}
      {c.situacao === 'aceito' && (
        <Fila>
          {c.outro.whatsapp && <Acao titulo={tr('Chamar no WhatsApp')} aoTocar={() => void Linking.openURL(linkWhatsapp(c.outro.whatsapp!, `Oi, ${c.outro.nome.split(' ')[0]}! Sobre ${dataBonita(c.quando)}…`)!)} />}
          {c.repertorioUrl && <Acao titulo={tr('Ver as músicas')} aoTocar={() => void Linking.openURL(c.repertorioUrl!)} />}
        </Fila>
      )}
      {c.situacao === 'aberto' && c.sentido === 'recebido' && !c.minhaVez && !saindo && <Fila><Acao titulo={tr('Desistir')} rotulo={tr('Desistir do convite')} aoTocar={() => setSaindo('recusar')} /></Fila>}
      {podeCancelar && !saindo && <Fila><Acao alerta titulo={tr('Cancelar')} rotulo={tr('Cancelar o convite')} aoTocar={() => setSaindo('cancelar')} /></Fila>}
    </Cartao>
  );
}

const hora = (iso: string) => new Date(iso).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function Conversa({ aberto: { convite: c, mensagens }, token }: { aberto: ConviteAberto; token: string }) {
  const cliente = useQueryClient();
  const [texto, setTexto] = useState('');
  const mandar = useMutation({
    mutationFn: () => api.escreverNoConvite(token, c.id, texto.trim()),
    onSuccess: (r) => { setTexto(''); cliente.setQueryData<ConviteAberto>(['rede', 'convite', c.id, token], (v) => v && { ...v, mensagens: r.mensagens }); },
  });
  if (!c.podeConversar && mensagens.length === 0) return null;
  return (
    <Cartao titulo={tr('Conversa')}>
      {mensagens.length === 0 && <Texto suave>{tr('Combine aqui a passagem de som, as músicas e o que mais precisar.')}</Texto>}
      {mensagens.map((m) => (
        <View key={m.id} style={[estilos.balao, m.minha ? estilos.meu : estilos.dela]} accessibilityLabel={`${m.minha ? tr('Você') : c.outro.nome}: ${m.texto}`}>
          <Text style={[estilos.texto, m.minha && { color: cores.sobrePrimaria }]}>{m.texto}</Text>
          <Text style={[estilos.hora, m.minha && { color: cores.sobrePrimaria }]}>{hora(m.criadoEm)}</Text>
        </View>
      ))}
      {c.podeConversar ? (
        <>
          <Campo value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel={tr('Mensagem')} placeholder={tr('Escreva para {0}…', c.outro.nome.split(' ')[0])} />
          {mandar.isError && <Aviso>{mandar.error.message}</Aviso>}
          <Botao secundario titulo={tr('Enviar')} onPress={() => mandar.mutate()} carregando={mandar.isPending} desabilitado={!texto.trim()} />
        </>
      ) : <Texto suave>{tr('A conversa fechou.')}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m },
  balao: { maxWidth: '85%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: raio.campo, gap: 2 },
  meu: { alignSelf: 'flex-end', backgroundColor: cores.primaria },
  dela: { alignSelf: 'flex-start', backgroundColor: cores.neutroSuave },
  texto: { fontFamily: fontes.texto, fontSize: 15, lineHeight: 21, color: cores.texto },
  hora: { fontFamily: fontes.texto, fontSize: 11, color: cores.textoSuave, alignSelf: 'flex-end' },
});
