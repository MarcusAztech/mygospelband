import { tr } from '@/lib/idioma';
import { notaDaParte, type ListaMusicas, type Musica, type VersaoMusica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { CombinadoDaMusica, CombinarBatidas } from '@/lib/ensino/combinado';
import { useIgreja } from '@/lib/igreja-atual';
import { CamposDaBusca } from '@/lib/musicas/achar-musica';
import { Acao, Aviso, CamposMusica, CamposVersao, Fila, Links, paraMusica, paraVersao, rascunhoDaMusica, rascunhoDaVersao, versaoVazia } from '@/lib/musicas/campos-musica';
import { Pouso } from '@/lib/movimento/voo';
import { LigacoesDaMusica } from '@/lib/musicas/ligacoes-da-musica';
import { MinhaAnotacao } from '@/lib/musicas/anotacao';
import { VezesTocada } from '@/lib/musicas/vezes';
import { AvisarProblema, CompartilharComunidade } from '@/lib/musicas/comunidade';
import { LetraDaVersao } from '@/lib/musicas/letra-versao';
import { PartiturasDaVersao } from '@/lib/musicas/partituras';
import { mensagemDaMusica } from '@/lib/musicas/mandar-musica';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { OuvirTrecho } from '@/lib/musicas/mapa-em-fila';
import { semMomentos, videoDaVersao } from '@/lib/musicas/trechos-do-video';
import { TomPorVoz } from '@/lib/musicas/tom-por-voz';
import { SituacaoDaMusica } from '@/lib/musicas/situacao';
import { PorNumEncontro } from '@/lib/musicas/usar-em';
import { SugestaoDaMusica } from '@/lib/musicas/sugestao';
import { duracaoTexto, NOME_TEMA, resumoVersao, textoUso, versaoPrincipal } from '@/lib/musicas/dados';
import { diferencasDaPrincipal } from '@/lib/musicas/comparar-versoes';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Página da música: dados, versões da igreja, links para ouvir e mapa da canção. */
export default function PaginaMusica() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const musica = useQuery({
    queryKey: ['musica', igrejaId, params.id], queryFn: () => api.musica(token!, igrejaId!, params.id), enabled: !!igrejaId,
    // Quem veio da lista já vê a música enquanto a página completa carrega.
    placeholderData: () => cliente.getQueryData<ListaMusicas>(['musicas-igreja', igrejaId])?.itens.find((x) => x.id === params.id),
  });
  // Qual formulário está aberto: a música, uma versão (id) ou uma versão nova.
  const [editando, setEditando] = useState<string | null>(null);
  const m = musica.data;
  const guardar = useGuardar(igrejaId ?? '', () => undefined);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Música'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && musica.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre com a conta da sua igreja para ver esta música.')}</Texto></Cartao>}
      {musica.isError && <Cartao><Texto>{musica.error.message}</Texto></Cartao>}
      {m && token && igrejaId && (
        <>
          {editando === 'musica'
            ? <EditarMusica musica={m} token={token} igrejaId={igrejaId} lider={lider} fechar={() => setEditando(null)} />
            : (
              <Cartao titulo={m.titulo} acao={m.camada === 'igreja' ? <Acao titulo={tr('Editar')} aoTocar={() => setEditando('musica')} /> : undefined}>
                <View style={estilos.linha}>
                  <Pouso chave={`musica:${m.id}`} style={estilos.tomGrande}><Text style={estilos.textoTomGrande}>{versaoPrincipal(m)?.tom ?? m.tomOriginal ?? '–'}</Text></Pouso>
                  <View style={{ flex: 1 }}>
                    {m.autores.length > 0 && <Texto>{m.autores.join(', ')}</Texto>}
                    <Texto suave>{[m.tomOriginal && tr('Tom original {0}', m.tomOriginal), m.bpm && `${m.bpm} BPM`].filter(Boolean).join(' · ') || tr('Tom original não informado')}</Texto>
                  </View>
                </View>
                <Texto suave>{textoUso(m.uso) ?? tr('Ainda não entrou no repertório de nenhum culto.')}</Texto>
                {m.temas.length > 0 && (
                  <View style={estilos.fila}>{m.temas.map((t) => <Etiqueta key={t} tom="marca">{NOME_TEMA[t as keyof typeof NOME_TEMA] ?? t}</Etiqueta>)}</View>
                )}
                <Texto suave>{tr('Origem: {0}', m.origemDeclarada)}</Texto>
                <CombinadoDaMusica musicaId={m.id} igrejaId={igrejaId} token={token} />
                {lider && <CombinarBatidas musicaId={m.id} titulo={m.titulo} igrejaId={igrejaId} versao={versaoPrincipal(m)} />}
                {lider && <PorNumEncontro musica={m} token={token} igrejaId={igrejaId} />}
                <SituacaoDaMusica musica={m} token={token} igrejaId={igrejaId} lider={lider} />
              </Cartao>
            )}

          <LigacoesDaMusica musica={m} igrejaId={igrejaId} token={token} />

          <Cartao><MinhaAnotacao musicaId={m.id} titulo={m.titulo} igrejaId={igrejaId} token={token} /></Cartao>

          <SugestaoDaMusica musica={m} token={token} igrejaId={igrejaId} lider={lider} />

          {m.versoes.map((v) => (editando === v.id
            ? <EditarVersao key={v.id} musica={m} versao={v} token={token} igrejaId={igrejaId} lider={lider} fechar={() => setEditando(null)} />
            : <CartaoVersao key={v.id} versao={v} principal={versaoPrincipal(m)}
                aoTocar={v.daIgreja ? () => router.push({ pathname: '/tocar', params: { igrejaId, musica: m.id, versao: v.id } }) : undefined} acoes={(
                <Fila>
                  <Acao titulo={tr('Mandar pelo WhatsApp')} rotulo={tr('Mandar {0}, {1}, pelo WhatsApp', m.titulo, v.nome)} aoTocar={() => void Linking.openURL(linkWhatsappGrupo(mensagemDaMusica(m, v)))} />
                  {v.daIgreja && !v.principal && <TornarPrincipal versao={v} musicaId={m.id} token={token} igrejaId={igrejaId} aoGuardar={guardar} />}
                </Fila>
              )} editar={v.daIgreja ? () => setEditando(v.id) : undefined}
                anexos={v.daIgreja && (
                  <>
                    <LetraDaVersao versao={v} outras={m.versoes.filter((o) => o.daIgreja && o.id !== v.id)} musicaId={m.id} titulo={m.titulo} autores={m.autores} token={token} igrejaId={igrejaId} lider={lider} aoGuardarMusica={guardar} />
                    <TomPorVoz versao={v} musicaId={m.id} token={token} igrejaId={igrejaId} />
                    <PartiturasDaVersao versaoId={v.id} musicaId={m.id} token={token} igrejaId={igrejaId} lider={lider} />
                  </>
                )} />))}

          <VezesTocada musicaId={m.id} igrejaId={igrejaId} token={token} />

          {editando === 'nova'
            ? <EditarVersao musica={m} token={token} igrejaId={igrejaId} lider={lider} fechar={() => setEditando(null)} />
            : <Botao secundario titulo={m.versoes.length ? tr('Cadastrar outra versão') : tr('Indicar a versão que a igreja toca')} onPress={() => setEditando('nova')} />}

          {!m.versoes.some((v) => v.daIgreja) && editando !== 'nova' && <Texto suave>{tr('A letra, a cifra e as partituras ficam guardadas na versão que a igreja toca.')}</Texto>}

          {m.camada === 'igreja' && lider && <CompartilharComunidade musica={m} token={token} igrejaId={igrejaId} />}
          {m.camada === 'comunidade' && <AvisarProblema musicaId={m.id} token={token} />}
        </>
      )}
    </Tela>
  );
}

function CartaoVersao({ versao: v, principal, aoTocar, editar, acoes, anexos }: { versao: VersaoMusica; principal: VersaoMusica | null; aoTocar?: () => void; editar?: () => void; acoes: ReactNode; anexos?: ReactNode }) {
  const video = videoDaVersao(v.links);
  const muda = principal && principal.id !== v.id ? diferencasDaPrincipal(principal, v) : [];
  return (
    <Cartao titulo={v.nome} acao={editar && <Acao titulo={tr('Editar')} aoTocar={editar} />}>
      {v.daIgreja ? v.principal && <Etiqueta tom="ambar">{tr('Versão principal')}</Etiqueta> : <Etiqueta>{tr('Versão da comunidade')}</Etiqueta>}
      <View style={estilos.linha}>
        <View style={estilos.tom}><Text style={estilos.textoTom}>{v.tom ?? '–'}</Text></View>
        <View style={{ flex: 1 }}><Texto>{resumoVersao({ ...v, nome: '' }) || tr('Sem detalhes ainda')}</Texto></View>
        {aoTocar && <Acao titulo={tr('Tocar')} rotulo={tr('Tocar {0}, com a cifra em tela cheia', v.nome)} aoTocar={aoTocar} />}
      </View>
      {muda.length > 0 && (
        <View style={{ gap: 4 }}>
          <Text style={estilos.subtitulo}>{tr('O que muda da principal')}</Text>
          {muda.map((f) => <Texto key={f}>{f}</Texto>)}
        </View>
      )}
      <Links links={v.links} />
      {v.mapa.length > 0 && (
        <View style={{ gap: 4 }}>
          <Text style={estilos.subtitulo}>{tr('Mapa da canção')}</Text>
          {v.mapa.map((p, n) => (
            <View key={n} style={estilos.linha}>
              <Text style={estilos.ordem}>{n + 1}</Text>
              <Texto forte>{`${tr(p.parte)}${p.vezes > 1 ? ` ${p.vezes}x` : ''}`}</Texto>
              {video && p.noVideo !== undefined && <OuvirTrecho video={video} parte={tr(p.parte)} segundos={p.noVideo} />}
              {(p.compassos || notaDaParte(p)) && (
                <View style={{ flex: 1 }}><Texto suave>{[p.compassos && `${p.compassos} ${p.compassos === 1 ? tr('compasso') : tr('compassos')}`, notaDaParte(p)].filter(Boolean).join(' · ')}</Texto></View>
              )}
            </View>
          ))}
        </View>
      )}
      {v.observacoes && <Texto suave>{v.observacoes}</Texto>}
      {anexos}
      {acoes}
    </Cartao>
  );
}

/** A principal é a que entra sozinha nos repertórios. Os que já têm versão escolhida não mudam. */
function TornarPrincipal({ versao, musicaId, token, igrejaId, aoGuardar }: { versao: VersaoMusica; musicaId: string; token: string; igrejaId: string; aoGuardar: (m: Musica) => void }) {
  const corpo = paraVersao({ ...rascunhoDaVersao(versao), principal: true });
  const tornar = useMutation({ mutationFn: () => api.salvarVersao(token, igrejaId, musicaId, corpo!, versao.id), onSuccess: aoGuardar });
  if (!corpo) return null;
  return (
    <>
      <Acao titulo={tornar.isPending ? tr('Guardando…') : tr('Tornar principal')} rotulo={tr('Tornar {0} a versão principal', versao.nome)} aoTocar={() => { if (!tornar.isPending) tornar.mutate(); }} />
      {tornar.isError && <Aviso>{tornar.error.message}</Aviso>}
    </>
  );
}

interface Edicao { musica: Musica; token: string; igrejaId: string; lider: boolean; fechar: () => void }

/** Guarda a resposta na página e atualiza as listas que mostram a música. */
function useGuardar(igrejaId: string, fechar: () => void) {
  const cliente = useQueryClient();
  return (m: Musica) => {
    cliente.setQueryData(['musica', igrejaId, m.id], m);
    void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
    void cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
    void cliente.invalidateQueries({ queryKey: ['repertorios', igrejaId] });
    fechar();
  };
}

function EditarMusica({ musica, token, igrejaId, lider, fechar }: Edicao) {
  const router = useRouter();
  const cliente = useQueryClient();
  const guardar = useGuardar(igrejaId, fechar);
  const [r, setR] = useState(() => rascunhoDaMusica(musica));
  const corpo = paraMusica(r);
  const salvar = useMutation({ mutationFn: () => api.alterarMusica(token, igrejaId, musica.id, corpo!), onSuccess: guardar });
  const apagar = useMutation({
    mutationFn: () => api.apagarMusica(token, igrejaId, musica.id),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      router.replace('/musicas');
    },
  });
  return (
    <Cartao titulo={tr('Editar música')} acao={<Acao titulo={tr('Cancelar')} aoTocar={fechar} />}>
      <CamposMusica valor={r} aoMudar={setR} />
      {(salvar.error ?? apagar.error) && <Aviso>{(salvar.error ?? apagar.error)!.message}</Aviso>}
      <Botao titulo={tr('Salvar')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!corpo} />
      {lider && <Apagar titulo={tr('Apagar música')} aoConfirmar={() => apagar.mutate()} />}
    </Cartao>
  );
}

function EditarVersao({ musica, versao, token, igrejaId, lider, fechar }: Edicao & { versao?: VersaoMusica }) {
  const guardar = useGuardar(igrejaId, fechar);
  const [r, setR] = useState(() => (versao ? rascunhoDaVersao(versao) : versaoVazia));
  const [procurando, setProcurando] = useState(false);
  const comAndamento = musica.versoes.filter((v) => v.bpm || v.mapa.length > 0).slice(0, 3);
  const corpo = paraVersao(r);
  const salvar = useMutation({ mutationFn: () => api.salvarVersao(token, igrejaId, musica.id, corpo!, versao?.id), onSuccess: guardar });
  const apagar = useMutation({ mutationFn: () => api.apagarVersao(token, igrejaId, musica.id, versao!.id), onSuccess: guardar });
  return (
    <Cartao titulo={versao ? tr('Editar versão') : tr('Nova versão')} acao={<Acao titulo={tr('Cancelar')} aoTocar={fechar} />}>
      {procurando ? (
        <CamposDaBusca token={token} inicial={`${musica.titulo} ${r.interprete}`.trim()} aoEscolher={(e) => {
          // Quem escolhe diz "é esta gravação": troca artista e duração. O nome que a igreja deu à versão fica.
          setR((v) => ({ ...v, interprete: e.interprete ?? v.interprete, nome: v.nome || e.versao || '', duracao: e.duracaoSegundos ? duracaoTexto(e.duracaoSegundos) : v.duracao }));
          setProcurando(false);
        }} />
      ) : <Acao titulo={tr('Procurar artista e duração')} aoTocar={() => setProcurando(true)} />}
      {!versao && comAndamento.length > 0 && (
        <View style={estilos.fila}>
          {comAndamento.map((v) => (
            <Acao key={v.id} titulo={tr('Copiar andamento e mapa de {0}', v.nome)}
              aoTocar={() => setR((x) => { const { bpm, compasso, mapa } = rascunhoDaVersao(v); return { ...x, bpm, compasso, mapa: semMomentos(mapa) }; })} />
          ))}
        </View>
      )}
      <CamposVersao valor={r} aoMudar={setR} token={token} termo={`${musica.titulo} ${r.interprete}`}
        aoLerLink={(d) => setR((v) => ({ ...v, interprete: v.interprete || d.interprete || '', nome: v.nome || d.versao || '' }))} />
      {musica.versoes.some((v) => v.daIgreja) && !versao?.principal && (
        <Acao titulo={r.principal ? tr('✓ Será a versão principal') : tr('Tornar a versão principal')} aoTocar={() => setR((v) => ({ ...v, principal: !v.principal }))} />
      )}
      {(salvar.error ?? apagar.error) && <Aviso>{(salvar.error ?? apagar.error)!.message}</Aviso>}
      <Botao titulo={tr('Salvar versão')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!corpo} />
      {lider && versao && <Apagar titulo={tr('Apagar versão')} aoConfirmar={() => apagar.mutate()} />}
    </Cartao>
  );
}

/** Apagar em dois toques, sem janela do navegador. */
function Apagar({ titulo, aoConfirmar }: { titulo: string; aoConfirmar: () => void }) {
  const [certeza, setCerteza] = useState(false);
  return certeza
    ? (
      <View style={estilos.fila}>
        <Acao alerta titulo={tr('Sim, apagar')} aoTocar={() => { setCerteza(false); aoConfirmar(); }} />
        <Acao titulo={tr('Não')} aoTocar={() => setCerteza(false)} />
      </View>
    )
    : <View style={estilos.fila}><Acao alerta titulo={titulo} aoTocar={() => setCerteza(true)} /></View>;
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  tomGrande: { minWidth: 56, height: 56, paddingHorizontal: 8, borderRadius: 18, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  textoTomGrande: { fontFamily: fontes.tituloForte, color: cores.sobrePrimaria, fontSize: 22 },
  tom: { width: 44, height: 44, borderRadius: 14, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, color: cores.primariaTexto, fontSize: 16 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  ordem: { width: 20, fontFamily: fontes.titulo, color: cores.textoSuave },
});
