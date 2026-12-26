import { trPronta } from '@/lib/idioma/prontas';
import { LOCALE, tr } from '@/lib/idioma';
import { DatasQueVem } from '@/lib/ministerio/datas-especiais';
import { PedidosParaEntrar } from '@/lib/ministerio/pedidos';
import { fraseDoMeuMes, ministraNoCulto, type Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { dataBonita } from '@/lib/datas';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Pilulas } from '@/lib/pilulas';
import { TicoDiz } from '@/lib/tico';
import { Avatar } from '@/lib/avatar';
import { IconeInstrumento } from '@/lib/instrumentos';
import { AprendendoDaBanda } from '@/lib/musicas/aprendendo-cartao';
import { coresDosMinisterios, DIAS_CURTOS, FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { MapaIgreja } from '@/lib/ministerio/mapa';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { nomeDoEvento } from '@/lib/evento';

const nomeConfirmacao = { pendente: tr('Aguardando'), confirmado: tr('Confirmado'), recusado: tr('Não vai') } as const;
const tomConfirmacao = { pendente: 'neutro', confirmado: 'marca', recusado: 'alerta' } as const;


export default function Ministerio() {
  const router = useRouter();
  const { token } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const igrejas = eu.data?.igrejas ?? [];
  const igrejaId = escolhida ?? igrejas[0]?.id ?? null;
  const igreja = igrejas.find((i) => i.id === igrejaId);
  const lider = igreja?.papel === 'lider' || igreja?.papel === 'admin';
  const cultos = useQuery({
    queryKey: ['cultos', igrejaId],
    queryFn: () => api.cultos(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });
  const ministerios = useQuery({
    queryKey: ['ministerios', igrejaId],
    queryFn: () => api.ministerios(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });

  // Contratar é só na web: as lojas não deixam o app mostrar preço nem levar a um pagamento de fora.
  const atencao = useQuery({
    queryKey: ['ministerios-atencao', igrejaId],
    queryFn: () => api.atencaoDosMinisterios(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });
  const atencaoPorId = new Map((atencao.data?.itens ?? []).map((a) => [a.ministerioId, a]));
  const assinatura = useQuery({
    queryKey: ['assinatura', igrejaId],
    queryFn: () => api.assinatura(token!, igrejaId!),
    enabled: Platform.OS === 'web' && !!token && !!igrejaId && lider,
  });

  if (!token) {
    return (
      <Tela titulo={tr('Ministério')}>
        <Cartao>
          <Texto>{tr('Entre para ver suas escalas, o repertório do culto e confirmar presença.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (eu.isPending) return <Tela><ActivityIndicator color={cores.primaria} /></Tela>;
  if (igrejas.length === 0) {
    return (
      <Tela titulo={tr('Ministério')}>
        <TicoDiz>{tr('Você ainda não está em nenhuma igreja. Pede o código de convite pro líder ou, se o líder é você, cadastra a sua.')}</TicoDiz>
        <Botao titulo={tr('Entrar ou criar igreja')} onPress={() => router.navigate('/perfil')} />
      </Tela>
    );
  }

  const meuId = eu.data!.usuario.id;
  const lista = ministerios.data?.itens ?? [];
  const corPorId = coresDosMinisterios(lista);
  const nomeMinisterio = (id: string | null) => lista.find((m) => m.id === id)?.nome;
  const abrirMinisterio = (id: string) => router.push({ pathname: '/ministerio/[id]', params: { id, igrejaId: igrejaId! } });
  const minhas = (cultos.data?.itens ?? []).filter((c) => c.escala.some((e) => e.usuarioId === meuId && !e.rascunho));
  const pendentes = minhas.filter((c) => c.escala.some((e) => e.usuarioId === meuId && !e.rascunho && e.confirmacao === 'pendente'));
  const proximos = (cultos.data?.itens ?? []).filter((c) => new Date(c.data).getTime() > Date.now() - 6 * 3_600_000).slice(0, 5);
  // O "confirmar de uma vez" só pega encontro que ainda vai acontecer e sem pedido de troca.
  const paraConfirmar = pendentes.flatMap((c) => (new Date(c.data).getTime() > Date.now()
    ? c.escala.filter((e) => e.usuarioId === meuId && !e.rascunho && e.confirmacao === 'pendente' && !e.troca) : [])).length;

  return (
    <Tela titulo={tr('Ministério')} subtitulo={igreja?.nome}>
      {igrejas.length > 1 && (
        <Pilulas opcoes={igrejas.map((i) => ({ valor: i.id, rotulo: i.nome }))} valor={igrejaId} aoEscolher={setEscolhida} />
      )}

      {ministerios.isPending && <ActivityIndicator color={cores.primaria} />}
      {ministerios.data && (
        <MapaIgreja nomeIgreja={igreja!.nome} ministerios={lista} corIgreja={igreja?.cor ?? cores.primaria} aoAbrir={abrirMinisterio} />
      )}
      {ministerios.data && lista.length === 0 && (
        <TicoDiz>{lider ? tr('Nenhum ministério ainda. Cria o primeiro que eu monto o palco.') : tr('A liderança ainda não cadastrou os ministérios.')}</TicoDiz>
      )}

      <Text style={estilos.secao} accessibilityRole="header">{tr('Informações importantes')}</Text>
      {pendentes.length > 0 && (
        <TicoDiz humor="desconfiado">{pendentes.length === 1 ? tr('Tem uma escala esperando você confirmar. Não me deixa no vácuo.') : tr('Tem {0} escalas esperando você confirmar.', pendentes.length)}</TicoDiz>
      )}
      {paraConfirmar > 1 && token && igrejaId && <ConfirmarTodas token={token} igrejaId={igrejaId} quantas={paraConfirmar} />}
      {token && igrejaId && <MeuMesNaEscala token={token} igrejaId={igrejaId} />}
      {token && igrejaId && <MeusLugaresFixos token={token} igrejaId={igrejaId} />}
      {token && igrejaId && <AprendendoDaBanda igrejaId={igrejaId} token={token} />}
      {cultos.isPending && <ActivityIndicator color={cores.primaria} />}
      {cultos.isError && <Cartao titulo={tr('Escalas')}><Texto>{tr('Não consegui carregar os cultos.')}</Texto></Cartao>}
      {minhas.slice(0, 3).map((c, i) => (
        <CartaoCulto key={c.id} culto={c} fechado={i > 0} igrejaId={igrejaId!} token={token} meuId={meuId} lider={lider} ministerio={nomeMinisterio(c.ministerioId)} />
      ))}

      {lider && token && igrejaId && <PedidosParaEntrar igrejaId={igrejaId} token={token} />}
      {lider && token && igrejaId && <DatasQueVem igrejaId={igrejaId} token={token} />}

      <Cartao titulo={tr('Próximos cultos e ensaios')}>
        {cultos.data && proximos.length === 0 && <Texto suave>{tr('Nenhum culto marcado nos próximos 60 dias.')}</Texto>}
        {proximos.map((c) => {
          const confirmados = c.escala.filter((e) => e.confirmacao === 'confirmado').length;
          return (
            <Pressable key={c.id} accessibilityRole="button" style={estilos.proximo}
              onPress={() => (lider
                ? router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId: igrejaId! } })
                : c.ministerioId && abrirMinisterio(c.ministerioId))}>
              <View style={estilos.dia}>
                <Text style={estilos.diaNumero}>{new Date(c.data).getDate()}</Text>
                <Text style={estilos.diaMes}>{new Date(c.data).toLocaleString(LOCALE, { month: 'short' }).replace('.', '')}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Texto forte>{c.tipo === 'culto' && !c.titulo ? (nomeMinisterio(c.ministerioId) ?? tr('Culto')) : `${nomeDoEvento(c)}${nomeMinisterio(c.ministerioId) ? ` · ${nomeMinisterio(c.ministerioId)}` : ''}`}</Texto>
                <Texto suave>{`${new Date(c.data).toLocaleString(LOCALE, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${c.local ? ` · ${c.local}` : ''}`}</Texto>
              </View>
              <View style={estilos.rostos}>
                {c.escala.slice(0, 4).map((e) => <Avatar key={e.id} nome={e.nome} pixel={e.avatar} tamanho={24} />)}
              </View>
              <Text style={estilos.contagem}>{c.escala.some((e) => e.rascunho) ? tr('rascunho') : `${confirmados}/${c.escala.length}`}</Text>
            </Pressable>
          );
        })}
        {lider && cultos.data && (
          <Botao secundario={proximos.length > 0} titulo={proximos.length ? tr('Marcar culto ou ensaio') : tr('Marcar o primeiro culto')}
            onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId: igrejaId! } })} />
        )}
      </Cartao>

      {lista.length > 0 && (
        <Cartao titulo={tr('Ministérios')}>
          {lista.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" style={estilos.proximo} onPress={() => abrirMinisterio(m.id)}>
              <View style={[estilos.bolinha, { backgroundColor: corPorId.get(m.id) }]} />
              <View style={{ flex: 1 }}>
                <Texto forte>{m.nome}</Texto>
                <Texto suave>{[m.encontros.map((e) => `${DIAS_CURTOS[e.dia]} ${e.hora}`).join(', '), m.local].filter(Boolean).join(' · ') || tr('Sem horário cadastrado')}</Texto>
                {(() => {
                  const a = atencaoPorId.get(m.id);
                  const avisos = [
                    a?.sugestoesNaoLidas ? `💡 ${a.sugestoesNaoLidas} ${a.sugestoesNaoLidas === 1 ? tr('sugestão nova') : tr('sugestões novas')}` : null,
                    a?.equipamentosComProblema ? `🔧 ${a.equipamentosComProblema} ${a.equipamentosComProblema === 1 ? tr('equipamento com problema') : tr('equipamentos com problema')}` : null,
                    a?.comprasEsperando ? `🛒 ${a.comprasEsperando} ${a.comprasEsperando === 1 ? tr('pedido de compra') : tr('pedidos de compra')}` : null,
                  ].filter(Boolean);
                  return avisos.length > 0 && <Text style={estilos.atencao}>{avisos.join(' · ')}</Text>;
                })()}
              </View>
              <Text style={estilos.contagem}>{`${m.membros.length} 🎵`}</Text>
            </Pressable>
          ))}
          {lider && <Botao secundario titulo={tr('Novo ministério')} onPress={() => router.push({ pathname: '/ministerio-editar', params: { igrejaId: igrejaId! } })} />}
        </Cartao>
      )}
      {lider && ministerios.data && lista.length === 0 && (
        <Botao titulo={tr('Criar o primeiro ministério')} onPress={() => router.push({ pathname: '/ministerio-editar', params: { igrejaId: igrejaId! } })} />
      )}

      {igrejaId && (
        <Atalhos grupos={[
          { titulo: tr('Escala'), itens: [
            { icone: '🗓️', rotulo: tr('Escala do mês'), rota: '/escala-mes' },
            { icone: '🔁', rotulo: tr('Trocas de escala'), rota: '/trocas' },
            { icone: '🎉', rotulo: tr('Seu ano no ministério'), rota: '/retrospectiva' },
            ...(lider ? [
              { icone: '👥', rotulo: tr('Equipes fixas'), rota: '/equipes' },
              { icone: '✋', rotulo: tr('Disponibilidade do mês'), rota: '/disponibilidade' },
            ] : []),
          ] },
          { titulo: tr('Igreja'), itens: [
            { icone: '💬', rotulo: tr('Conversas'), rota: '/conversas' },
            { icone: '📌', rotulo: tr('Mural de recados'), rota: '/recados' },
            { icone: '🤝', rotulo: tr('Rede de músicos'), rota: '/rede' },
            { icone: '📆', rotulo: tr('Agenda no calendário'), rota: '/agenda-igreja' },
            ...(lider ? [
              ...(Platform.OS === 'web' ? [{ icone: '🖥️', rotulo: tr('Painel para tela grande'), rota: '/painel' }] : []),
              { icone: '🙋', rotulo: tr('Pessoas e papéis'), rota: '/membros' },
              { icone: '🎸', rotulo: tr('Instrumentos'), rota: '/instrumentos' },
              { icone: '🎓', rotulo: tr('Aulas indicadas'), rota: '/aulas-indicadas' },
              ...(assinatura.data?.ligada ? [{ icone: '💳', rotulo: tr('Plano e assinatura'), rota: '/plano' }] : []),
            ] : []),
          ] },
          ...(lider ? [{ titulo: tr('Relatórios'), itens: [
            { icone: '📊', rotulo: tr('Quem tocou quanto'), rota: '/relatorio-escala' },
            { icone: '🤩', rotulo: tr('Como foram os encontros'), rota: '/relatorio-encontros' },
            { icone: '🕘', rotulo: tr('Quem fez o quê'), rota: '/historico' },
          ] }] : []),
        ]} aoAbrir={(rota) => router.push({ pathname: rota as never, params: { igrejaId } })} />
      )}
    </Tela>
  );
}

type Atalho = { icone: string; rotulo: string; rota: string };

/** Atalhos agrupados em grade de duas colunas, no lugar da pilha de botões iguais. */
function Atalhos({ grupos, aoAbrir }: { grupos: { titulo: string; itens: Atalho[] }[]; aoAbrir: (rota: string) => void }) {
  return (
    <>
      {grupos.filter((g) => g.itens.length).map((g) => (
        <Cartao key={g.titulo} titulo={g.titulo}>
          <View style={estilos.grade}>
            {g.itens.map((a) => (
              <Pressable key={a.rota} accessibilityRole="button" accessibilityLabel={a.rotulo} onPress={() => aoAbrir(a.rota)}
                style={({ pressed }) => [estilos.atalho, pressed && { opacity: 0.7 }]}>
                <Text style={estilos.atalhoIcone}>{a.icone}</Text>
                <Text style={estilos.atalhoRotulo} numberOfLines={3}>{a.rotulo}</Text>
              </Pressable>
            ))}
          </View>
        </Cartao>
      ))}
    </>
  );
}

/** `fechado`: os encontros depois do primeiro mostram só a minha parte, até pedirem o resto. */
function CartaoCulto({ culto, igrejaId, token, meuId, lider, ministerio, fechado }: {
  culto: Culto; igrejaId: string; token: string; meuId: string; lider: boolean; ministerio?: string; fechado: boolean;
}) {
  const [aberto, setAberto] = useState(!fechado);
  const cliente = useQueryClient();
  const router = useRouter();
  const confirmar = useMutation({
    mutationFn: ({ escalaId, confirmacao }: { escalaId: string; confirmacao: 'confirmado' | 'recusado' }) =>
      api.confirmarEscala(token, igrejaId, escalaId, confirmacao),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  const minha = culto.escala.find((e) => e.usuarioId === meuId && !e.rascunho);

  return (
    <Cartao titulo={dataBonita(culto.data)}>
      {(ministerio || culto.local) && <Texto suave>{[ministerio, culto.local].filter(Boolean).join(' · ')}</Texto>}

      {minha && (
        <View style={estilos.destaque}>
          <Texto forte>{tr('Você está escalado: {0}{1}', tr(minha.funcao), minha.tom ? tr(' · tom {0}', minha.tom) : '')}</Texto>
          {minha.confirmacao === 'pendente' ? (
            <View style={estilos.linha}>
              <View style={{ flex: 1 }}>
                <Botao titulo={tr('Confirmo')} carregando={confirmar.isPending}
                  onPress={() => confirmar.mutate({ escalaId: minha.id, confirmacao: 'confirmado' })} />
              </View>
              <View style={{ flex: 1 }}>
                <Botao secundario titulo={tr('Não posso')} carregando={confirmar.isPending}
                  onPress={() => confirmar.mutate({ escalaId: minha.id, confirmacao: 'recusado' })} />
              </View>
            </View>
          ) : <Etiqueta tom={tomConfirmacao[minha.confirmacao]}>{nomeConfirmacao[minha.confirmacao]}</Etiqueta>}
        </View>
      )}

      {!aberto ? <Botao secundario titulo={tr('Ver escala e repertório')} onPress={() => setAberto(true)} /> : (<>
      <Text style={estilos.subtitulo}>{tr('Escala')}</Text>
      {culto.escala.length === 0 ? <Texto suave>{tr('Ninguém escalado ainda.')}</Texto> : culto.escala.map((e) => (
        <View key={e.id} style={estilos.item}>
          <Avatar nome={e.nome} pixel={e.avatar} tamanho={36} />
          <View style={{ flex: 1 }}>
            <Texto forte>{e.nome}</Texto>
            <View style={estilos.linhaFuncao}>
              <IconeInstrumento funcao={e.funcao} cor={cores.primariaTexto} tamanho={15} />
              <Text style={estilos.funcao}>{`${tr(e.funcao)}${e.tom ? ` · ${e.tom}` : ''}`}</Text>
            </View>
            {e.indisponivel && <Text style={estilos.aviso}>{tr('Marcou que está indisponível')}</Text>}
          </View>
          {e.rascunho ? <Etiqueta>{tr('Rascunho')}</Etiqueta> : <Etiqueta tom={tomConfirmacao[e.confirmacao]}>{nomeConfirmacao[e.confirmacao]}</Etiqueta>}
        </View>
      ))}

      <Text style={estilos.subtitulo}>{tr('Repertório')}</Text>
      {culto.repertorio.length === 0 ? <Texto suave>{tr('Repertório ainda não definido.')}</Texto> : culto.repertorio.map((m) => (
        <View key={`${m.ordem}-${m.musicaId}`} style={estilos.item}>
          <View style={estilos.tom}><Text style={estilos.textoTom}>{m.tom ?? '–'}</Text></View>
          <View style={{ flex: 1 }}><Texto>{m.titulo}</Texto></View>
        </View>
      ))}
      {culto.repertorio.length > 0 && (
        <Botao titulo={tr('Ensaiar o repertório')} onPress={() => router.push({ pathname: '/ensaio/[id]', params: { id: culto.id, igrejaId } })} />
      )}
      {!lider && ministraNoCulto(culto, meuId) && (
        <Botao secundario titulo={culto.repertorio.length ? tr('Mudar o repertório (você ministra)') : tr('Montar o repertório (você ministra)')}
          onPress={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} />
      )}
      {lider && (
        <Botao secundario titulo={tr('Montar escala e repertório')}
          onPress={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} />
      )}
      </>)}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  atalho: {
    flexBasis: '30%', flexGrow: 1, minHeight: 76, padding: espaco.p, gap: 4,
    borderRadius: raio.campo, backgroundColor: cores.primariaFundo, justifyContent: 'center', alignItems: 'center',
  },
  atalhoIcone: { fontSize: 22 },
  atalhoRotulo: { fontFamily: fontes.textoForte, fontSize: 12, lineHeight: 15, color: cores.primariaTexto, textAlign: 'center' },
  secao: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto, marginTop: espaco.p },
  proximo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, paddingVertical: 4 },
  dia: { width: 44, height: 48, borderRadius: 14, backgroundColor: cores.primariaFundo, alignItems: 'center', justifyContent: 'center' },
  diaNumero: { fontFamily: fontes.tituloForte, fontSize: 18, color: cores.primariaTexto, lineHeight: 20 },
  diaMes: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.primariaTexto, textTransform: 'uppercase' },
  rostos: { flexDirection: 'row', gap: -6 },
  contagem: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, minWidth: 28, textAlign: 'right' },
  bolinha: { width: 14, height: 14, borderRadius: 7 },
  atencao: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.alerta, marginTop: 2 },
  linha: { flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' },
  destaque: { backgroundColor: cores.primariaClara, borderRadius: raio.campo + 4, padding: espaco.m, gap: espaco.p + 2 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  item: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  funcao: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
  linhaFuncao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  tom: { minWidth: 36, height: 28, paddingHorizontal: 6, borderRadius: 10, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
});

/** Um toque para confirmar todas as escalas que esperam resposta (as com pedido de troca ficam como estão). */
function ConfirmarTodas({ token, igrejaId, quantas }: { token: string; igrejaId: string; quantas: number }) {
  const cliente = useQueryClient();
  const confirmar = useMutation({
    mutationFn: () => api.confirmarTodasEscalas(token, igrejaId),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  return (
    <View>
      <Botao titulo={confirmar.isPending ? tr('Confirmando…') : tr('Confirmar as {0} de uma vez', quantas)} onPress={() => confirmar.mutate()} desabilitado={confirmar.isPending} />
      {confirmar.isError && <Texto>{tr('Não consegui confirmar agora. Tenta de novo daqui a pouco.')}</Texto>}
    </View>
  );
}

/** "Seus lugares fixos": onde a pessoa tem lugar certo na escala. Some quando não tem nenhum. */
/** "Em dezembro você está em 2 encontros." Com limite ou mínimo marcado, diz como está em relação a eles. */
function MeuMesNaEscala({ token, igrejaId }: { token: string; igrejaId: string }) {
  const q = useQuery({ queryKey: ['meu-mes', igrejaId], queryFn: () => api.meuMes(token, igrejaId) });
  if (!q.data) return null;
  return (
    <Cartao titulo={tr('Seu mês na escala')}>
      <Texto>{trPronta(fraseDoMeuMes(q.data))}</Texto>
      <Texto suave>{tr('Até quantas vezes e pelo menos quantas vezes você topa tocar fica em Perfil → Meu nome e o que eu toco.')}</Texto>
    </Cartao>
  );
}

function MeusLugaresFixos({ token, igrejaId }: { token: string; igrejaId: string }) {
  const q = useQuery({ queryKey: ['meus-lugares-fixos', igrejaId], queryFn: () => api.meusLugaresFixos(token, igrejaId) });
  const itens = q.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={tr('Seus lugares fixos')}>
      {itens.map((f) => (
        <Texto key={f.id}>{`📌 ${tr(FUNCAO_DO_INSTRUMENTO[f.instrumento])} · ${f.ministerio}: ${f.descricao.charAt(0).toLowerCase()}${f.descricao.slice(1)}`}</Texto>
      ))}
      <Texto suave>{tr('Nesses dias a escala põe você primeiro, se estiver livre. Se não puder, marque em "Dias em que não posso".')}</Texto>
    </Cartao>
  );
}
