import { tr } from '@/lib/idioma';
import { descreverAniversario, detalheDoEncontro, encontrosSemCulto, fraseDoMarco, quandoFazAniversario, mostrarBoasVindas, tempoNoMinisterio, type Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { IconeInstrumento } from '@/lib/instrumentos';
import { CuidarDaEquipe } from '@/lib/ministerio/cuidado';
import { IndicadoresDoMinisterio } from '@/lib/ministerio/indicadores';
import { CoberturaDoMinisterio } from '@/lib/ministerio/cobertura';
import { EscalaFixaDoMinisterio } from '@/lib/ministerio/escala-fixa';
import { MoverPessoa } from '@/lib/ministerio/mover';
import { PausasDoMinisterio } from '@/lib/ministerio/pausas';
import { ChamarGente, PedirParaEntrar, SairDoMinisterio } from '@/lib/ministerio/pedidos';
import { coresDosMinisterios, DIAS, FUNCAO_DO_INSTRUMENTO, NOMES_NIVEL } from '@/lib/ministerio/cores';
import { PublicarRascunho } from '@/lib/ministerio/rascunho';
import { fraseSemEscala } from '@/lib/ministerio/rascunho-dados';
import { Palco } from '@/lib/ministerio/palco';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';
import { parabensNaConversa } from '@/lib/aniversario-dados';
import { RecadosDoMinisterio } from '@/lib/ministerio/recados-do-ministerio';
import { EnquetesDoMinisterio } from '@/lib/ministerio/enquetes-do-ministerio';
import { iconeDoLink } from '@/lib/ministerio/links';
import { SugestoesDoMinisterio } from '@/lib/ministerio/sugestoes';
import { OracaoDoMinisterio } from '@/lib/ministerio/oracao';
import { MetasDoMinisterio } from '@/lib/ministerio/metas';
import { PassosDoMinisterio } from '@/lib/ministerio/passos';
import { RelatorioDoMes } from '@/lib/ministerio/relatorio-mes';
import { EquipamentosDoMinisterio } from '@/lib/ministerio/equipamentos';
import { ComprasDoMinisterio } from '@/lib/ministerio/compras';
import { ObrigadosDoMinisterio } from '@/lib/ministerio/obrigados';
import { abaInicial, abasDoMinisterio, pendenciasDasAbas, type AbaMinisterio } from '@/lib/ministerio/abas';
import { enquetesAbertas } from '@/lib/ministerio/enquetes-abertas';
import { pressionado } from '@/lib/acessivel';

const nomeConfirmacao = { pendente: tr('Aguardando'), confirmado: tr('Confirmado'), recusado: tr('Não vai') } as const;
const tomConfirmacao = { pendente: 'neutro', confirmado: 'marca', recusado: 'alerta' } as const;

/** Um ministério: o palco com os músicos, o cadastro e a lista de escalas. */
export default function TelaMinisterio() {
  const { id, igrejaId, pedir, aba: abaPedida } = useLocalSearchParams<{ id: string; igrejaId: string; pedir?: string; aba?: string }>();
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId), enabled: !!token });
  const cultos = useQuery({
    queryKey: ['cultos-ministerio', igrejaId, id], queryFn: () => api.cultosDoMinisterio(token!, igrejaId, id), enabled: !!token,
  });
  const posicao = ministerios.data?.itens.findIndex((m) => m.id === id) ?? -1;
  const m = posicao >= 0 ? ministerios.data!.itens[posicao] : undefined;
  const papel = eu.data?.igrejas.find((i) => i.id === igrejaId)?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const [movendo, setMovendo] = useState<string | null>(null);
  const meuId = eu.data?.usuario.id;
  const [abaEscolhida, setAba] = useState<AbaMinisterio | null>(null);
  const aba = abaEscolhida ?? abaInicial(pedir === '1' ? 'pessoas' : abaPedida, lider);
  // Mesmas chaves dos cartões de cada aba: o React Query reaproveita, sem pedir duas vezes.
  const dele = !!token && !!m && (lider || m.liderId === meuId || !!(meuId && m.membros.some((p) => p.usuarioId === meuId)));
  const qSug = useQuery({ queryKey: ['sugestoes', id], queryFn: () => api.sugestoesMinisterio(token!, igrejaId, id), enabled: dele });
  const qOra = useQuery({ queryKey: ['oracao', id], queryFn: () => api.pedidosOracao(token!, igrejaId, id), enabled: dele });
  const qEnq = useQuery({ queryKey: ['conversa-enquetes', id], queryFn: () => api.enquetesDaConversa(token!, igrejaId, id), enabled: dele });
  const qEq = useQuery({ queryKey: ['equipamentos', id], queryFn: () => api.equipamentos(token!, igrejaId, id), enabled: dele });
  const qCompras = useQuery({ queryKey: ['compras', id], queryFn: () => api.compras(token!, igrejaId, id), enabled: dele });
  const pendencias = pendenciasDasAbas({
    sugestoesNaoLidas: qSug.data?.todas ? qSug.data.naoLidas : 0,
    pedidosSemOracao: qOra.data?.itens.filter((p) => !p.respondidoEm && !p.meu && !p.eu).length,
    enquetesSemVoto: enquetesAbertas(qEnq.data?.itens ?? [], 99).filter((e) => !e.votei).length,
    equipamentosComProblema: qEq.data ? qEq.data.comProblema + qEq.data.atrasados + qEq.data.revisaoVencida : undefined,
    comprasEsperando: qCompras.data?.lideranca ? qCompras.data.esperando : 0,
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: m?.nome ?? tr('Ministério'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {ministerios.isPending && <ActivityIndicator color={cores.primaria} />}
      {ministerios.data && !m && <TicoDiz humor="desconfiado">{tr('Esse ministério não existe mais. Ou nunca existiu. Suspeito.')}</TicoDiz>}
      {m && (
        <>
          <Palco membros={m.membros} cor={coresDosMinisterios(ministerios.data!.itens).get(m.id)!} />

          {m.boasVindas && mostrarBoasVindas(m.membros.find((p) => p.usuarioId === meuId)?.desde, new Date()) && (
            <Cartao titulo={tr('Boas-vindas ao {0}! 🎉', m.nome)}><Texto>{m.boasVindas}</Texto></Cartao>
          )}
          <Cartao titulo={m.nome} acao={lider ? (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/ministerio-editar', params: { igrejaId, id } })}>
              <Text style={estilos.link}>{tr('Editar')}</Text>
            </Pressable>
          ) : undefined}>
            {m.descricao && <Texto>{m.descricao}</Texto>}
            {(lider || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
              <Botao secundario titulo={tr('💬 Conversa do ministério')} onPress={() => router.push({ pathname: '/conversa/[id]', params: { id, igrejaId: igrejaId! } })} />
            )}
            <Info rotulo={tr('Onde')} valor={m.local} />
            <Info rotulo={tr('Quando')} valor={m.encontros.map((e) => `${DIAS[e.dia]} ${e.hora} · ${detalheDoEncontro(e)}`).join('\n') || null} />
            <Info rotulo={tr('Formação')} valor={m.tipoBanda && tr(m.tipoBanda)} />
            <Info rotulo={tr('Nível dos músicos')} valor={m.nivel ? NOMES_NIVEL[m.nivel] : null} />
          </Cartao>

          <View style={estilos.abas} accessibilityRole="tablist">
            {abasDoMinisterio(lider).map((a) => (
              <Pressable key={a.aba} accessibilityRole="tab" aria-selected={aba === a.aba} {...pressionado(aba === a.aba)} onPress={() => setAba(a.aba)}
                accessibilityLabel={pendencias[a.aba] ? tr('{0}, {1} pedindo atenção', a.rotulo, pendencias[a.aba]) : undefined}
                style={[estilos.aba, aba === a.aba && estilos.abaAtiva]}>
                <Text style={[estilos.abaTexto, aba === a.aba && estilos.abaTextoAtivo]}>{a.rotulo}</Text>
                {!!pendencias[a.aba] && <View style={estilos.bolinha}><Text style={estilos.bolinhaTexto}>{pendencias[a.aba]}</Text></View>}
              </Pressable>
            ))}
          </View>

          {aba === 'pessoas' && <>
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <PassosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token}
              outros={(ministerios.data?.itens ?? []).filter((o) => o.id !== m.id && (lider || o.liderId === meuId)).map((o) => ({ id: o.id, nome: o.nome }))} />
          )}
          <AniversariosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} ministerioNome={m.nome} token={token!}
            podeConversar={!!(lider || (meuId && m.membros.some((p) => p.usuarioId === meuId)))} />

          <Cartao titulo={tr('Quem toca ({0})', m.membros.length)}>
            {m.membros.length === 0 && <Texto suave>{tr('Ninguém ainda.')}</Texto>}
            {m.membros.map((p) => (
              <View key={p.membroId}>
              <Pressable style={estilos.linha} disabled={!lider} accessibilityRole={lider ? 'button' : undefined}
                aria-expanded={lider ? movendo === p.membroId : undefined} accessibilityHint={lider ? tr('Toque para passar para outro ministério') : undefined}
                onPress={() => setMovendo(movendo === p.membroId ? null : p.membroId)}>
                <Avatar nome={p.nome} pixel={p.avatar} tamanho={36} />
                <View style={{ flex: 1 }}>
                  <Texto forte>{p.nome}</Texto>
                  {p.desde && <Texto suave>{tr('No ministério {0}', tempoNoMinisterio(p.desde)).replace(tr('No ministério chegou'), tr('Chegou'))}</Texto>}
                </View>
                <View style={estilos.icones}>
                  {p.instrumentos.map((i) => (
                    <View key={i} accessibilityLabel={tr(FUNCAO_DO_INSTRUMENTO[i])} style={estilos.icone}>
                      <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[i]} cor={cores.primariaTexto} tamanho={18} />
                    </View>
                  ))}
                </View>
              </Pressable>
              {lider && movendo === p.membroId && igrejaId && token && (
                <MoverPessoa igrejaId={igrejaId} token={token} de={m.id} membroId={p.membroId} nome={p.nome}
                  outros={ministerios.data!.itens.filter((o) => o.id !== m.id)} fechar={() => setMovendo(null)} />
              )}
              </View>
            ))}
            {meuId && !m.membros.some((p) => p.usuarioId === meuId) && !lider && igrejaId && token && (
              <PedirParaEntrar ministerioId={m.id} nome={m.nome} igrejaId={igrejaId} token={token} abrir={pedir === '1'} />
            )}
            {meuId && !lider && igrejaId && token && m.membros.some((p) => p.usuarioId === meuId) && (
              <PedirParaEntrar ministerioId={m.id} nome={m.nome} igrejaId={igrejaId} token={token}
                jaToco={m.membros.find((p) => p.usuarioId === meuId)!.instrumentos} />
            )}
            {meuId && igrejaId && token && m.membros.some((p) => p.usuarioId === meuId) && (
              <SairDoMinisterio ministerioId={m.id} nome={m.nome} igrejaId={igrejaId} token={token}
                aoSair={() => void cliente.invalidateQueries()} />
            )}
            {lider && igrejaId && token && (
              <ChamarGente ministerioId={m.id} nome={m.nome} igrejaId={igrejaId} token={token}
                igrejaNome={eu.data?.igrejas.find((i) => i.id === igrejaId)?.nome ?? 'igreja'} />
            )}
          </Cartao>

          </>}
          {aba === 'juntos' && <>
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <ObrigadosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} membros={m.membros} meuId={meuId} />
          )}
          {igrejaId && token && (lider || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <RecadosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} lider={lider} />
          )}
          {igrejaId && token && (lider || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <EnquetesDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <SugestoesDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <OracaoDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          </>}
          {aba === 'recursos' && <>
          {(m.links?.length ?? 0) > 0 && (
            <Cartao titulo={tr('Links do ministério')}>
              {m.links!.map((l) => (
                <Pressable key={l.url} accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', l.titulo)} onPress={() => void Linking.openURL(l.url)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44 }}>
                  <Text style={{ fontSize: 20 }}>{iconeDoLink(l.url)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={estilos.link}>{l.titulo}</Text>
                    <Texto suave>{new URL(l.url).hostname.replace(/^www\./, '')}</Texto>
                  </View>
                </Pressable>
              ))}
            </Cartao>
          )}
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <MetasDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <EquipamentosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          {igrejaId && token && (lider || m.liderId === meuId || (meuId && m.membros.some((p) => p.usuarioId === meuId))) && (
            <ComprasDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} />
          )}
          </>}
          {aba === 'cuidar' && lider && <>
          {lider && igrejaId && token && <CuidarDaEquipe ministerioId={m.id} igrejaId={igrejaId} token={token} />}
          {lider && igrejaId && token && <PausasDoMinisterio ministerioId={m.id} igrejaId={igrejaId} token={token} />}
          {lider && igrejaId && token && <RelatorioDoMes ministerioId={m.id} igrejaId={igrejaId} token={token} />}
          {lider && igrejaId && token && <IndicadoresDoMinisterio ministerioId={m.id} igrejaId={igrejaId} token={token} />}
          {lider && igrejaId && token && <CoberturaDoMinisterio ministerioId={m.id} igrejaId={igrejaId} token={token} />}
          </>}
          {aba === 'escalas' && <>
          {igrejaId && token && meuId && m.membros.some((p) => p.usuarioId === meuId) && (
            <PassosDoMinisterio igrejaId={igrejaId} ministerioId={m.id} token={token} soPendentes />
          )}
          <Cartao titulo={tr('Escalas')}>
            {cultos.isPending && <ActivityIndicator color={cores.primaria} />}
            {cultos.data?.itens.length === 0 && <Texto suave>{lider ? tr('Nenhuma escala marcada. Cria a próxima aqui embaixo.') : tr('Nenhuma escala marcada nos próximos 60 dias.')}</Texto>}
            {lider && cultos.data && (
              <PublicarRascunho cultos={cultos.data.itens} igrejaId={igrejaId} token={token!} aoPublicar={() => Promise.all([
                cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }), cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
              ])} />
            )}
            {cultos.data?.itens.map((c) => (
              <LinhaEscala key={c.id} culto={c} igrejaId={igrejaId} token={token!} meuId={meuId} lider={lider}
                aoAbrir={() => router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId } })} />
            ))}
            {lider && (
              <Botao titulo={tr('Nova escala')} onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId, ministerioId: id } })} />
            )}
            {lider && m && cultos.data && <FaltaCriar encontros={encontrosSemCulto(m.encontros, cultos.data.itens, new Date())} />}
            {lider && m && <MontarMes igrejaId={igrejaId} ministerioId={id} token={token!} encontros={m.encontros.length} />}
          </Cartao>
          {igrejaId && token && <EscalaFixaDoMinisterio ministerioId={m.id} igrejaId={igrejaId} token={token} lider={lider} membros={m.membros} />}
          </>}
        </>
      )}
    </Tela>
  );
}

/** Cria de uma vez os cultos das próximas semanas pelos encontros e, se quiser, já escala em rodízio. */
function MontarMes({ igrejaId, ministerioId, token, encontros }: { igrejaId: string; ministerioId: string; token: string; encontros: number }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [semanas, setSemanas] = useState(4);
  const [escalar, setEscalar] = useState(true);
  const [rascunho, setRascunho] = useState(false);
  const gerar = useMutation({
    mutationFn: () => api.gerarCultos(token, igrejaId, ministerioId, semanas, escalar, escalar && rascunho),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos-ministerio', igrejaId, ministerioId] }),
  });
  if (!aberto) return <Botao secundario titulo={tr('Montar as próximas semanas')} onPress={() => { setAberto(true); gerar.reset(); }} />;
  if (encontros === 0) {
    return <Texto suave>{tr('Para montar as semanas de uma vez, cadastre os dias e horários dos encontros em "Editar".')}</Texto>;
  }
  const r = gerar.data;
  return (
    <View style={estilos.montar}>
      <Texto forte>{tr('Montar as próximas semanas')}</Texto>
      <Texto suave>{tr('Cria um culto para cada encontro do ministério e pula as datas que já têm escala.')}</Texto>
      <View style={estilos.opcoes}>
        {[2, 4, 8].map((n) => (
          <Pressable key={n} accessibilityRole="radio" aria-checked={semanas === n} onPress={() => setSemanas(n)}
            style={[estilos.opcao, semanas === n && estilos.opcaoAtiva]}>
            <Text style={[estilos.textoOpcao, semanas === n && { color: cores.sobrePrimaria }]}>{tr('{0} semanas', n)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="checkbox" aria-checked={escalar} onPress={() => setEscalar((v) => !v)} style={estilos.marcar}>
        <Text style={estilos.caixa}>{escalar ? '☑' : '☐'}</Text>
        <Texto>{tr('Já escalar em rodízio (quem tocou menos entra primeiro)')}</Texto>
      </Pressable>
      {escalar && (
        <Pressable accessibilityRole="checkbox" aria-checked={rascunho} onPress={() => setRascunho((v) => !v)} style={estilos.marcar}>
          <Text style={estilos.caixa}>{rascunho ? '☑' : '☐'}</Text>
          <Texto>{tr('Deixar em rascunho (ninguém é avisado até você publicar)')}</Texto>
        </Pressable>
      )}
      {gerar.isError && <Texto>{gerar.error.message}</Texto>}
      {r && (
        <Texto>{[
          r.cultos.length === 0 ? tr('Nenhum culto novo.') : `${r.cultos.length} ${r.cultos.length === 1 ? tr('culto criado') : tr('cultos criados')}.`,
          r.jaExistiam ? tr(r.jaExistiam === 1 ? '{0} já existia.' : '{0} já existiam.', r.jaExistiam) : '',
          r.vagasSemGente ? tr(r.vagasSemGente === 1 ? '{0} vaga ficou sem ninguém.' : '{0} vagas ficaram sem ninguém.', r.vagasSemGente) : '',
        ].filter(Boolean).join(' ')}</Texto>
      )}
      <Botao titulo={tr('Criar')} onPress={() => gerar.mutate()} carregando={gerar.isPending} />
      <Botao secundario titulo={tr('Fechar')} onPress={() => setAberto(false)} />
    </View>
  );
}

/** Lembra a liderança dos encontros fixos das próximas 2 semanas que ainda não viraram escala. */
function FaltaCriar({ encontros }: { encontros: { data: Date; encontro: { nome: string } }[] }) {
  if (encontros.length === 0) return null;
  const lista = encontros.map((f) => `${f.encontro.nome}, ${dataBonita(f.data.toISOString())}`).join('; ');
  return (
    <Texto>{tr('🗓️ {0} das próximas 2 semanas: {1}. Use "Montar as próximas semanas".', encontros.length === 1 ? tr('Falta criar 1 encontro fixo') : tr('Faltam criar {0} encontros fixos', encontros.length), lista)}</Texto>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <View style={estilos.info}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

function LinhaEscala({ culto, igrejaId, token, meuId, lider, aoAbrir }: {
  culto: Culto; igrejaId: string; token: string; meuId?: string; lider: boolean; aoAbrir: () => void;
}) {
  const cliente = useQueryClient();
  const router = useRouter();
  const minhas = culto.escala.filter((e) => e.usuarioId === meuId && !e.rascunho);
  const pendente = minhas.find((e) => e.confirmacao === 'pendente');
  const confirmar = useMutation({
    mutationFn: async (confirmacao: 'confirmado' | 'recusado') => {
      for (const e of minhas) await api.confirmarEscala(token, igrejaId, e.id, confirmacao);
    },
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }), cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
    ]),
  });
  return (
    <View style={estilos.escala}>
      <Pressable accessibilityRole={lider ? 'button' : undefined} disabled={!lider} onPress={aoAbrir} style={{ gap: 6 }}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Texto forte>{dataBonita(culto.data)}</Texto>
            {culto.local && <Texto suave>{culto.local}</Texto>}
          </View>
          {lider && <Text style={estilos.link}>{tr('Montar ›')}</Text>}
        </View>
        <View style={estilos.rostos}>
          {culto.escala.length === 0 && <Texto suave>{fraseSemEscala(culto)}</Texto>}
          {culto.escala.map((e) => (
            <View key={e.id} style={[estilos.rosto, e.rascunho && { opacity: 0.55 }]} accessibilityLabel={`${e.nome}, ${tr(e.funcao)}, ${e.rascunho ? tr('rascunho') : nomeConfirmacao[e.confirmacao]}`}>
              <Avatar nome={e.nome} pixel={e.avatar} tamanho={32} />
              <View style={[estilos.selo, { backgroundColor: e.confirmacao === 'confirmado' ? cores.certo : e.confirmacao === 'recusado' ? cores.alerta : cores.textoSuave }]}>
                <IconeInstrumento funcao={e.funcao} cor={e.confirmacao === 'confirmado' ? cores.sobreCerto : e.confirmacao === 'recusado' ? cores.sobreAlerta : cores.cartao} tamanho={11} />
              </View>
            </View>
          ))}
        </View>
        {culto.escala.some((e) => e.rascunho) && <Etiqueta>{tr('Rascunho: só a liderança vê')}</Etiqueta>}
        {culto.repertorio.length > 0 && <Texto suave>{tr(culto.repertorio.length > 1 ? tr('{0} músicas: {1}') : tr('{0} música: {1}'), culto.repertorio.length, culto.repertorio.map((r) => r.titulo).join(', '))}</Texto>}
      </Pressable>
      {minhas.length > 0 && (pendente ? (
        <View style={estilos.linha}>
          <Text style={[estilos.valor, { flex: 1 }]}>{tr('Você: {0}', minhas.map((e) => tr(e.funcao)).join(tr(' e ')))}</Text>
          <Pressable accessibilityRole="button" style={[estilos.botaoMini, { backgroundColor: cores.primaria }]} onPress={() => confirmar.mutate('confirmado')}>
            <Text style={[estilos.textoMini, { color: cores.sobrePrimaria }]}>{tr('Confirmo')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={[estilos.botaoMini, { backgroundColor: cores.neutroSuave }]} onPress={() => confirmar.mutate('recusado')}>
            <Text style={estilos.textoMini}>{tr('Não posso')}</Text>
          </Pressable>
        </View>
      ) : <Etiqueta tom={tomConfirmacao[minhas[0]!.confirmacao]}>{tr('Você: {0}', nomeConfirmacao[minhas[0]!.confirmacao])}</Etiqueta>)}
      {culto.repertorio.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/ensaio/[id]', params: { id: culto.id, igrejaId } })}>
          <Text style={estilos.link}>{tr('Ensaiar o repertório ›')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  abas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  aba: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: cores.cartao },
  bolinha: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.alerta },
  bolinhaTexto: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.sobreAlerta },
  abaAtiva: { backgroundColor: cores.primaria },
  abaTexto: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
  abaTextoAtivo: { color: cores.sobrePrimaria },
  montar: { gap: espaco.p, padding: espaco.m, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  opcoes: { flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' },
  opcao: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  opcaoAtiva: { backgroundColor: cores.primaria },
  textoOpcao: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  marcar: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  caixa: { fontSize: 22, color: cores.primariaTexto },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  info: { gap: 2 },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.6 },
  valor: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  icones: { flexDirection: 'row', gap: 4 },
  icone: { width: 30, height: 30, borderRadius: 15, backgroundColor: cores.primariaFundo, alignItems: 'center', justifyContent: 'center' },
  escala: { gap: espaco.p, padding: espaco.m, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  rostos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rosto: { width: 36, height: 36 },
  selo: { position: 'absolute', right: -2, bottom: -2, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: cores.cartao },
  botaoMini: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  textoMini: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.texto },
});

/** Quem do ministério faz aniversário ou completa ano(s) de ministério nos próximos 30 dias (some quando não há ninguém). */
function AniversariosDoMinisterio({ igrejaId, ministerioId, ministerioNome, token, podeConversar }: { igrejaId: string; ministerioId: string; ministerioNome: string; token: string; podeConversar: boolean }) {
  const router = useRouter();
  const q = useQuery({
    queryKey: ['aniversariantes', igrejaId, ministerioId], queryFn: () => api.aniversariantes(token, igrejaId, 30, ministerioId), enabled: !!token,
  });
  const marcos = useQuery({ queryKey: ['marcos-ministerio', igrejaId, 30], queryFn: () => api.marcosMinisterio(token, igrejaId, 30), enabled: !!token });
  const itens = q.data?.itens ?? [];
  const daqui = (marcos.data?.itens ?? []).filter((m) => m.ministerioId === ministerioId);
  const nomeMinisterio = daqui[0]?.ministerio ?? ministerioNome;
  const textoDeHoje = parabensNaConversa(itens.filter((a) => a.emDias === 0).map((a) => a.nome), daqui.filter((m) => m.emDias === 0), nomeMinisterio);
  const abrirConversa = () => router.push({ pathname: '/conversa/[id]', params: { id: ministerioId, igrejaId } });
  const mandar = useMutation({ mutationFn: () => api.mandarMensagem(token, igrejaId, ministerioId, textoDeHoje) });
  const enviado = mandar.isSuccess;
  if (itens.length === 0 && daqui.length === 0) return null;
  return (
    <Cartao titulo={tr('🎂 Datas que vêm aí na equipe')}>
      {itens.map((a) => (
        <View key={a.usuarioId} style={estilos.linha}>
          <Avatar nome={a.nome} pixel={a.avatar} tamanho={32} />
          <View style={{ flex: 1 }}>
            <Texto forte>{a.nome}</Texto>
            <Texto suave>{tr('Aniversário: {0} · {1}', quandoFazAniversario(a.emDias).toLowerCase(), descreverAniversario(a.aniversario))}</Texto>
          </View>
        </View>
      ))}
      {daqui.map((m) => (
        <View key={`marco-${m.usuarioId}`} style={estilos.linha}>
          <Avatar nome={m.nome} pixel={m.avatar} tamanho={32} />
          <View style={{ flex: 1 }}>
            <Texto forte>{m.nome}</Texto>
            <Texto suave>{`🎉 ${fraseDoMarco(m)}`}</Texto>
          </View>
        </View>
      ))}
      {podeConversar && !!textoDeHoje && (enviado ? (
        <Botao secundario titulo={tr('Parabéns enviado · abrir a conversa ›')} onPress={abrirConversa} />
      ) : (
        <Botao titulo={tr('🎉 Dar os parabéns na conversa')} onPress={() => mandar.mutate()} carregando={mandar.isPending} />
      ))}
      {mandar.isError && <Texto>{mandar.error.message}</Texto>}
    </Cartao>
  );
}
