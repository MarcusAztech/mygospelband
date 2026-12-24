import { tr } from '@/lib/idioma';
import { RetrospectivaNoHoje } from '@/lib/ministerio/retrospectiva-hoje';
import { fraseDaChegada } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Apresentacao } from '@/lib/apresentacao-cartao';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { pendenciasDaEscala } from '@/lib/ministerio/pendencias';
import { TreinoDeHoje } from '@/lib/ensino/treino-de-hoje';
import { minhasProximas } from '@/lib/minhas-escalas';
import { nomeDoEvento } from '@/lib/evento';
import { AprendendoNoHoje } from '@/lib/musicas/aprendendo-cartao';
import { FaltaNoRepertorio } from '@/lib/musicas/falta-no-culto-cartao';
import { SugeridasNoHoje } from '@/lib/musicas/sugeridas-cartao';
import { CaminhoDoCulto } from '@/lib/movimento/caminho';
import { Festa } from '@/lib/movimento/festa';
import { PrimeirosPassos } from '@/lib/primeiros-passos-cartao';
import { MeuPreparo } from '@/lib/prontidao';
import { RedeNoHoje } from '@/lib/rede/convites';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { quandoFoi, recadosDoHoje, recadosNaoLidos } from '@/lib/recados';
import { PedirTroca, VagasParaAssumir } from '@/lib/ministerio/trocas';
import { PedidoNoHoje } from '@/lib/ministerio/disponibilidade';
import { MinistracoesNoHoje } from '@/lib/ministerio/ministracoes';
import { DenunciasNoHoje } from '@/lib/ministerio/denuncia';
import { EnquetesNoHoje, MinhasEnquetesFechadas } from '@/lib/ministerio/enquetes-hoje';
import { MencoesNoHoje } from '@/lib/ministerio/mencoes-hoje';
import { SugestoesNoHoje } from '@/lib/ministerio/sugestoes-hoje';
import { ComprasNoHoje } from '@/lib/ministerio/compras-hoje';
import { ObrigadosNoHoje } from '@/lib/ministerio/obrigados';
import { BotaoCheguei } from '@/lib/ministerio/cheguei';
import { OracaoNoHoje } from '@/lib/ministerio/oracao-hoje';
import { PassosNoHoje } from '@/lib/ministerio/passos-hoje';
import { ComoFoiNoHoje } from '@/lib/ministerio/como-foi';
import { TarefasNoHoje } from '@/lib/ministerio/tarefas';
import { VagasNoHoje } from '@/lib/ministerio/vagas';
import { AniversariantesNoHoje, MarcosNoHoje } from '@/lib/ministerio/aniversarios';

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? tr('Bom dia') : h < 18 ? tr('Boa tarde') : tr('Boa noite');
}

export default function Hoje() {
  const router = useRouter();
  const { token } = useSessao();
  const saude = useQuery({ queryKey: ['saude'], queryFn: api.saude });
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const igrejaId = eu.data?.igrejas[0]?.id;
  const cultos = useQuery({
    queryKey: ['cultos', igrejaId],
    queryFn: () => api.cultos(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });
  const recados = useQuery({
    queryKey: ['recados', igrejaId],
    queryFn: () => api.recados(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });
  const recadosHoje = recados.data ? recadosDoHoje(recados.data.itens, new Date()) : [];
  const recadosNovos = recados.data ? recadosNaoLidos(recados.data.itens) : 0;
  const meuId = eu.data?.usuario.id;
  const cliente = useQueryClient();
  const minhasEscalas = meuId && cultos.data ? minhasProximas(cultos.data.itens, meuId, new Date()) : [];
  const atual = minhasEscalas[0];
  const proximo = atual?.culto;
  const minha = atual ? { ...atual.minhas[0]!, confirmacao: atual.situacao } : undefined;
  const funcoes = atual?.minhas.map((e) => `${tr(e.funcao)}${e.tom ? tr(' (tom {0})', e.tom) : ''}`).join(tr(' e '));
  const responder = useMutation({
    mutationFn: async (confirmacao: 'confirmado' | 'recusado') => {
      for (const e of atual!.minhas) await api.confirmarEscala(token!, igrejaId!, e.id, confirmacao);
    },
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  const nome = eu.data?.usuario.nome.split(' ')[0];
  const papel = eu.data?.igrejas[0]?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const ministerios = useQuery({
    queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId && lider,
  });
  const vagas = new Map((ministerios.data?.itens ?? []).flatMap((m) => (m.vagas ? [[m.id, m.vagas] as const] : [])));
  const pendencias = lider && cultos.data ? pendenciasDaEscala(cultos.data.itens, new Date(), 14, vagas) : [];

  const fala = !token
    ? tr('Oi! Eu sou o Tico, o metrônomo sincero. Entra aí que eu te mostro tua escala e o que falta treinar.')
    : minha?.confirmacao === 'pendente'
      ? tr('Tem escala pra confirmar. O líder não lê mente, avisa logo.')
      : proximo
        ? tr('Escala confirmada. Agora é treinar o repertório, que no culto não tem “tenta de novo”.')
        : tr('Nenhuma escala por enquanto. Ótimo momento pra treinar sem pressa.');

  return (
    <Tela>
      <View style={estilos.topo}>
        <View style={estilos.avatar}><Text style={estilos.letra}>{(nome ?? '?').slice(0, 1).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={estilos.ola} accessibilityRole="header">{nome ? `${saudacao()}, ${nome}` : saudacao()}</Text>
          <Text style={estilos.sub}>{eu.data?.igrejas[0]?.nome ?? tr('MyGospelBand')}</Text>
        </View>
      </View>

      {token && eu.data && !igrejaId && eu.data.usuario.nome === eu.data.usuario.email.split('@')[0] && (
        <Cartao titulo={tr('Como a igreja vai te chamar?')}>
          <Texto suave>{tr('Por enquanto o seu nome é o começo do seu e-mail. Ponha o nome que o pessoal conhece e o que você toca.')}</Texto>
          <Botao titulo={tr('Pôr meu nome')} onPress={() => router.push('/editar-perfil')} />
        </Cartao>
      )}

      {token && igrejaId && <Apresentacao igrejaId={igrejaId} token={token} />}

      {lider && token && igrejaId && cultos.data && <PrimeirosPassos cultos={cultos.data.itens} igrejaId={igrejaId} token={token} />}

      {lider && token && igrejaId && <DenunciasNoHoje igrejaId={igrejaId} token={token} />}

      <TreinoDeHoje curto />

      {token ? (
        <Cartao titulo={!proximo ? tr('Próxima escala') : proximo.titulo ? nomeDoEvento(proximo) : proximo.tipo === 'ensaio' ? tr('Próximo ensaio') : proximo.tipo === 'evento' ? tr('Próximo evento') : tr('Próximo culto')} acao={proximo ? <Etiqueta tom={minha?.confirmacao === 'confirmado' ? 'marca' : 'ambar'}>
          {minha?.confirmacao === 'confirmado' ? tr('Confirmado') : minha?.confirmacao === 'recusado' ? tr('Não vai') : tr('Sem resposta')}
        </Etiqueta> : undefined}>
          {proximo && minha ? (
            <>
              <Texto forte>{dataBonita(proximo.data)}</Texto>
              {proximo.local && <Texto suave>{proximo.local}</Texto>}
              <Texto suave>{tr('Você: {0}', funcoes)}</Texto>
              {fraseDaChegada(proximo.data, proximo.chegadaMin) && <Texto forte>{`🕐 ${fraseDaChegada(proximo.data, proximo.chegadaMin)}`}</Texto>}
              {proximo.observacao && <Texto>{`📝 ${proximo.observacao}`}</Texto>}
              <View>
                <CaminhoDoCulto culto={proximo} todos={cultos.data!.itens} igrejaId={igrejaId!} token={token} usuarioId={meuId} />
                <Festa quando={responder.isSuccess && responder.variables === 'confirmado'} />
              </View>
              <BotaoCheguei data={proximo.data} minhas={atual!.minhas} igrejaId={igrejaId!} token={token} />
              {minha.confirmacao === 'pendente' && !atual!.minhas.some((e) => e.troca) && (
                <View style={estilos.responder}>
                  <View style={{ flex: 1 }}><Botao titulo={tr('Vou tocar')} onPress={() => responder.mutate('confirmado')} carregando={responder.isPending && responder.variables === 'confirmado'} /></View>
                  <View style={{ flex: 1 }}><Botao secundario titulo={tr('Não posso')} onPress={() => responder.mutate('recusado')} carregando={responder.isPending && responder.variables === 'recusado'} /></View>
                </View>
              )}
              {minha.confirmacao === 'recusado' && <Texto suave>{tr('Você avisou que não pode. A liderança já foi avisada.')}</Texto>}
              {minha.confirmacao !== 'recusado' && <PedirTroca minhas={atual!.minhas} igrejaId={igrejaId!} token={token} />}
              {responder.isError && <Texto>{responder.error.message}</Texto>}
              <MeuPreparo cultoId={proximo.id} igrejaId={igrejaId!} token={token} usuarioId={meuId!} repertorio={proximo.repertorio} />
              {proximo.repertorio.length > 0 && (
                <Botao titulo={tr('Ensaiar o repertório')} onPress={() => router.push({ pathname: '/ensaio/[id]', params: { id: proximo.id, igrejaId: igrejaId! } })} />
              )}
              <Botao secundario titulo={tr('Ver escala')} onPress={() => router.push('/ministerio')} />
              {minhasEscalas.length > 1 && (
                <View style={{ gap: 4 }}>
                  <Texto forte>{tr('Depois')}</Texto>
                  {minhasEscalas.slice(1, 4).map((m) => (
                    <Texto key={m.culto.id} suave>
                      {`${m.situacao === 'confirmado' ? '✓' : m.situacao === 'recusado' ? '✗' : '⏳'} ${dataBonita(m.culto.data)}${m.culto.tipo !== 'culto' || m.culto.titulo ? ` · ${nomeDoEvento(m.culto)}` : ''} · ${m.minhas.map((e) => tr(e.funcao)).join(tr(' e '))}`}
                    </Texto>
                  ))}
                </View>
              )}
            </>
          ) : (
            eu.data?.igrejas.length === 0 ? (
              <>
                <Texto suave>{tr('Entre na sua igreja com o convite do líder, ou cadastre a igreja se você for o líder.')}</Texto>
                <Botao titulo={tr('Entrar ou cadastrar a igreja')} onPress={() => router.push('/perfil')} />
              </>
            ) : (
              <Texto suave>{tr('Você não está em nenhuma escala nos próximos 60 dias.')}</Texto>
            )
          )}
        </Cartao>
      ) : (
        <Cartao titulo={tr('Sua escala e seu treino')}>
          <Texto>{tr('Entre com seu e-mail para ver as escalas da sua igreja e confirmar presença.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}

      {token && <RedeNoHoje token={token} />}
      {token && igrejaId && <MencoesNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <EnquetesNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <ObrigadosNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <SugestoesNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <ComprasNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <OracaoNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <PassosNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <MinhasEnquetesFechadas igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <MinistracoesNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <ComoFoiNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <TarefasNoHoje igrejaId={igrejaId} token={token} />}
      {token && igrejaId && <VagasNoHoje igrejaId={igrejaId} token={token} />}

      {token && igrejaId && <AprendendoNoHoje igrejaId={igrejaId} token={token} />}

      {token && igrejaId && <PedidoNoHoje igrejaId={igrejaId} token={token} lider={lider} />}

      {token && igrejaId && <VagasParaAssumir igrejaId={igrejaId} token={token} />}

      {token && igrejaId && <AniversariantesNoHoje igrejaId={igrejaId} token={token} usuarioId={meuId} />}
      {token && igrejaId && <MarcosNoHoje igrejaId={igrejaId} token={token} usuarioId={meuId} />}

      {token && igrejaId && <RetrospectivaNoHoje igrejaId={igrejaId} token={token} />}

      {recadosHoje.length > 0 && (
        <Cartao titulo={tr('Recados da liderança')} acao={<Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/recados', params: { igrejaId: igrejaId! } })}>
          <Text style={estilos.verMural}>{tr('{0}Ver mural ›', recadosNovos > 0 ? `${recadosNovos} ${recadosNovos === 1 ? tr('novo') : tr('novos')} · ` : '')}</Text></Pressable>}>
          {recadosHoje.map((r) => (
            <View key={r.id} style={estilos.recado}>
              <Text style={estilos.quando}>{`${r.lido === false ? '● ' : ''}${r.fixado ? '📌 ' : ''}${r.autor?.nome ?? tr('Liderança')} · ${quandoFoi(r.criadoEm, new Date())}`}</Text>
              <Texto>{r.texto.length > 220 ? `${r.texto.slice(0, 217).trimEnd()}…` : r.texto}</Texto>
            </View>
          ))}
        </Cartao>
      )}

      {/* Sem encontro marcado não há o que conferir: "tudo certo" enganaria. */}
      {lider && !!cultos.data?.itens.length && (
        <Cartao titulo={tr('Para resolver na escala')} acao={pendencias.length ? <Etiqueta tom="alerta">{String(pendencias.length)}</Etiqueta> : undefined}>
          {pendencias.length === 0 && <Texto suave>{tr('Tudo certo nas escalas das próximas duas semanas.')}</Texto>}
          {pendencias.slice(0, 6).map((p, k) => (
            <Pressable key={`${p.cultoId}-${k}`} accessibilityRole="link"
              onPress={() => router.push({ pathname: '/culto/[id]', params: { id: p.cultoId, igrejaId: igrejaId! } })}
              style={estilos.pendencia}>
              <View style={[estilos.ponto, { backgroundColor: p.peso === 0 ? cores.alerta : cores.ambar }]} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.quando}>{dataBonita(p.data)}</Text>
                <Texto>{p.texto}</Texto>
              </View>
              <Text style={estilos.seta}>›</Text>
            </Pressable>
          ))}
          {pendencias.length > 6 && <Texto suave>{tr('E mais {0}. Veja no Ministério.', pendencias.length - 6)}</Texto>}
        </Cartao>
      )}

      {lider && token && igrejaId && cultos.data && <FaltaNoRepertorio cultos={cultos.data.itens} igrejaId={igrejaId} token={token} />}

      {lider && token && igrejaId && cultos.data && <SugeridasNoHoje cultos={cultos.data.itens} igrejaId={igrejaId} token={token} />}

      <TicoDiz humor={minha?.confirmacao === 'pendente' ? 'desconfiado' : 'sorrindo'}>{fala}</TicoDiz>

      <Text style={estilos.rodape}>
        {saude.isError ? tr('Sem conexão com o servidor') : ''}
      </Text>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  recado: { gap: 2, paddingVertical: 2 },
  verMural: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  responder: { flexDirection: 'row', gap: espaco.p },
  pendencia: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  quando: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m - 4 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: cores.ambar, alignItems: 'center', justifyContent: 'center' },
  letra: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto },
  ola: { fontFamily: fontes.titulo, fontSize: 26, color: cores.texto, letterSpacing: -0.5 },
  sub: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  rodape: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
});
