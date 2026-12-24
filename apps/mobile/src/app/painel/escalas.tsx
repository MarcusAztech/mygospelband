import { tr } from '@/lib/idioma';
import type { Culto, ItemEscala } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Texto } from '@/lib/componentes';
import { andarMes, cultosDoMes, diaCurto, limitesDoMes, mesDe, nomeDoMes } from '@/lib/escala-mes';
import { ModoDaEscala, PublicarRascunho } from '@/lib/ministerio/rascunho';
import { nomeDoEvento } from '@/lib/evento';
import { IconeInstrumento } from '@/lib/instrumentos';
import { alertaDaPessoa, gradeDaEscala, jaPassou, vagasPorMinisterio, type CelulaDaGrade } from '@/lib/painel/dados';
import { LadoALado, Parte, TelaPainel, usePainel } from '@/lib/painel/pecas';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';

const MARCA = { confirmado: '✓', pendente: '…', recusado: '✗' } as const;
const SITUACAO = { confirmado: 'confirmou', pendente: tr('sem resposta'), recusado: tr('não pode ir') } as const;
const situacao = (e: ItemEscala) => (e.rascunho ? tr('rascunho, ainda não avisado') : SITUACAO[e.confirmacao]);

/** O mês inteiro em grade: funções nas linhas, encontros nas colunas. Clicar num quadro escala ou tira gente ali mesmo. */
export default function PainelEscalas() {
  const router = useRouter();
  const { token, igrejaId, pronto } = usePainel();
  const cliente = useQueryClient();
  const [mes, setMes] = useState(() => mesDe(new Date()));
  const [ministerioId, setMinisterioId] = useState('todos');
  const [tecnica, setTecnica] = useState(false);
  const [comPassados, setComPassados] = useState(false);
  const [modo, setModo] = useState<boolean | null>(null);
  const [aberta, setAberta] = useState<{ cultoId: string; funcao: string } | null>(null);
  const { de, ate } = limitesDoMes(mes);
  const cultos = useQuery({ queryKey: ['cultos-mes', igrejaId, de], queryFn: () => api.cultosDoPeriodo(token!, igrejaId!, de, ate), enabled: pronto });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: pronto });
  const lista = ministerios.data?.itens ?? [];
  const agora = new Date();
  const doMes = cultosDoMes(cultos.data?.itens ?? [], mes, { ministerioId: ministerioId === 'todos' ? null : ministerioId });
  const porVir = doMes.filter((c) => !jaPassou(c, agora));
  // No mês corrente, o que já passou empurraria para fora da tela justamente o que falta montar.
  const temOsDois = porVir.length > 0 && porVir.length < doMes.length;
  const colunas = temOsDois && !comPassados ? porVir : doMes;
  const grade = gradeDaEscala(colunas, vagasPorMinisterio(lista), agora, tecnica);
  // Sem escolha nesta visita: se o mês já tem rascunho, continua nele.
  const rascunho = modo ?? porVir.some((c) => c.escalaEmRascunho);
  const escolhido = colunas.find((c) => c.id === aberta?.cultoId);
  const atualizar = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['cultos-mes', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }),
    cliente.invalidateQueries({ queryKey: ['historico-recente', igrejaId] }),
    // Quem entrou num encontro muda quem está livre nos outros.
    cliente.invalidateQueries({ queryKey: ['substitutos'] }),
  ]);
  const mudarMes = (passo: number) => { setMes(andarMes(mes, passo)); setAberta(null); };
  const nome = (c: Culto) => [nomeDoEvento(c), lista.find((m) => m.id === c.ministerioId)?.nome].filter(Boolean).join(' · ');

  return (
    <TelaPainel titulo={tr('Escala do mês')} subtitulo={tr('Clique num quadro para escalar ou tirar alguém.')} acoes={(
      <>
        <Botao secundario titulo={tr('Imprimir ou mandar no grupo')} onPress={() => router.push({ pathname: '/escala-mes', params: { igrejaId: igrejaId! } })} />
        <Botao titulo={tr('Marcar encontro')} onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId: igrejaId! } })} />
      </>
    )}>
      <View style={estilos.controles}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Mês anterior')} onPress={() => mudarMes(-1)} style={estilos.seta}><Text style={estilos.setaTexto}>‹</Text></Pressable>
        <Text style={estilos.mes} accessibilityRole="header">{nomeDoMes(mes)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Próximo mês')} onPress={() => mudarMes(1)} style={estilos.seta}><Text style={estilos.setaTexto}>›</Text></Pressable>
        <Pilulas opcoes={[{ valor: 'banda', rotulo: tr('Banda') }, { valor: 'tudo', rotulo: tr('Banda e equipe técnica') }]} valor={tecnica ? 'tudo' : 'banda'}
          aoEscolher={(v) => setTecnica(v === 'tudo')} />
        {temOsDois && (
          <Pilulas opcoes={[{ valor: 'porVir', rotulo: tr('Próximos') }, { valor: 'mes', rotulo: tr('Mês inteiro') }]} valor={comPassados ? 'mes' : 'porVir'}
            aoEscolher={(v) => { setComPassados(v === 'mes'); setAberta(null); }} />
        )}
      </View>
      {lista.length > 1 && (
        <Pilulas opcoes={[{ valor: 'todos', rotulo: tr('Todos os ministérios') }, ...lista.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
          valor={ministerioId} aoEscolher={(v) => { setMinisterioId(v); setAberta(null); }} />
      )}
      {porVir.length > 0 && (
        <View style={estilos.controles}>
          <Text style={estilos.nomeFuncao}>{tr('Quem eu escalar agora:')}</Text>
          <ModoDaEscala rascunho={rascunho} aoMudar={setModo} />
        </View>
      )}
      {pronto && <PublicarRascunho cultos={colunas} igrejaId={igrejaId!} token={token!} aoPublicar={() => { setModo(null); return atualizar(); }} />}
      {cultos.isPending && <ActivityIndicator color={cores.primaria} />}
      {cultos.isError && <Texto>{cultos.error.message}</Texto>}
      {cultos.data && colunas.length === 0 && <Cartao><Texto>{tr('Nada marcado neste mês ainda.')}</Texto></Cartao>}
      {colunas.length > 0 && (
        <LadoALado>
          <Parte base={560} peso={3}>
            <Cartao>
              <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
                <View role="table" aria-label={tr('Escala de {0}', nomeDoMes(mes))} style={{ flexGrow: 1 }}>
                  <View role="row" style={estilos.linha}>
                    <View role="columnheader" style={estilos.colunaFuncao}><Text style={estilos.cabeca}>{tr('Função')}</Text></View>
                    {colunas.map((c) => (
                      <View key={c.id} role="columnheader" style={estilos.coluna}>
                        <Pressable accessibilityRole="link" accessibilityLabel={tr('Abrir {0}, {1}', nome(c), diaCurto(c.data))} style={estilos.encontro}
                          onPress={() => router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId: igrejaId! } })}>
                          <Text style={estilos.quando}>{diaCurto(c.data)}</Text>
                          <Texto suave>{nome(c)}</Texto>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                  {grade.map((l) => (
                    <View key={l.funcao} role="row" style={[estilos.linha, estilos.comBorda]}>
                      <View role="rowheader" style={[estilos.colunaFuncao, estilos.funcao]}>
                        <IconeInstrumento funcao={l.funcao} cor={cores.primariaTexto} tamanho={18} />
                        <Text style={estilos.nomeFuncao}>{tr(l.funcao)}</Text>
                      </View>
                      {l.celulas.map((celula, k) => {
                        const c = colunas[k]!;
                        return (
                          <View key={c.id} role="cell" style={estilos.coluna}>
                            <Quadro celula={celula} rotulo={`${tr(l.funcao)}, ${diaCurto(c.data)}`} passou={jaPassou(c, agora)}
                              escolhido={aberta?.cultoId === c.id && aberta.funcao === l.funcao}
                              aoAbrir={() => setAberta({ cultoId: c.id, funcao: l.funcao })} />
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
              <Texto suave>{tr('✓ confirmou   … sem resposta   ✗ não pode ir   ⚠ precisa de atenção   ✎ rascunho, só a liderança vê')}</Texto>
            </Cartao>
          </Parte>
          {aberta && escolhido && (
            <Parte base={300}>
              <MontarQuadro key={`${escolhido.id}-${aberta.funcao}`} culto={escolhido} nome={nome(escolhido)} funcao={aberta.funcao} igrejaId={igrejaId!} token={token!}
                passou={jaPassou(escolhido, agora)} rascunho={rascunho} atualizar={atualizar} aoFechar={() => setAberta(null)} />
            </Parte>
          )}
        </LadoALado>
      )}
    </TelaPainel>
  );
}

function Quadro({ celula, rotulo, passou, escolhido, aoAbrir }: {
  celula: CelulaDaGrade; rotulo: string; passou: boolean; escolhido: boolean; aoAbrir: () => void;
}) {
  const { pessoas, faltam } = celula;
  const lido = pessoas.length ? pessoas.map((e) => `${e.nome} ${alertaDaPessoa(e)?.toLowerCase() ?? situacao(e)}${e.rascunho && alertaDaPessoa(e) ? ', rascunho' : ''}`).join(', ') : tr('ninguém');
  return (
    <Pressable accessibilityRole="button" aria-expanded={escolhido} onPress={aoAbrir}
      accessibilityLabel={`${rotulo}: ${lido}${faltam ? tr('. Falta {0}', faltam) : ''}`}
      style={({ pressed }) => [estilos.quadro, faltam > 0 && estilos.quadroFalta, escolhido && estilos.quadroEscolhido, pressed && { opacity: 0.7 }]}>
      {pessoas.map((e) => (
        <Text key={e.id} numberOfLines={1} style={[estilos.pessoa, e.confirmacao === 'recusado' && estilos.recusou, e.confirmacao === 'confirmado' && estilos.confirmou, e.rascunho && estilos.emRascunho]}>
          {`${e.confirmacao !== 'recusado' && alertaDaPessoa(e) ? '⚠' : e.rascunho ? '✎' : MARCA[e.confirmacao]} ${e.nome.split(' ')[0]}`}
        </Text>
      ))}
      {faltam > 0 && <Text style={estilos.falta}>{faltam === 1 ? tr('Falta 1') : tr('Faltam {0}', faltam)}</Text>}
      {pessoas.length === 0 && faltam === 0 && <Text style={estilos.vazio}>{passou ? '–' : '+'}</Text>}
    </Pressable>
  );
}

/** Quem está naquela função daquele encontro, e quem pode entrar. */
function MontarQuadro({ culto, nome, funcao, igrejaId, token, passou, rascunho, atualizar, aoFechar }: {
  culto: Culto; nome: string; funcao: string; igrejaId: string; token: string; passou: boolean; rascunho: boolean; atualizar: () => Promise<unknown>; aoFechar: () => void;
}) {
  const router = useRouter();
  const pessoas = culto.escala.filter((e) => e.funcao === funcao);
  const livres = useQuery({ queryKey: ['substitutos', culto.id, funcao], queryFn: () => api.substitutos(token, igrejaId, culto.id, funcao), enabled: !passou });
  const escalar = useMutation({ mutationFn: (membroId: string) => api.escalar(token, igrejaId, culto.id, membroId, funcao, undefined, rascunho), onSettled: atualizar });
  const tirar = useMutation({ mutationFn: (escalaId: string) => api.desescalar(token, igrejaId, escalaId), onSettled: atualizar });
  const ocupado = escalar.isPending || tirar.isPending;
  const erro = escalar.error ?? tirar.error;

  return (
    <Cartao titulo={tr(funcao)} acao={<Acao titulo={tr('Fechar')} aoTocar={aoFechar} />}>
      <Texto suave>{`${diaCurto(culto.data)} · ${nome}`}</Texto>
      {pessoas.length === 0 && <Texto>{tr('Ninguém nesta função ainda.')}</Texto>}
      {pessoas.map((e) => (
        <View key={e.id} style={estilos.item}>
          <Avatar nome={e.nome} pixel={e.avatar} tamanho={36} />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto forte>{e.nome}</Texto>
            {e.convidado ? <Etiqueta tom="ambar">{tr('De fora')}</Etiqueta> : <Texto suave>{alertaDaPessoa(e) ?? situacao(e)}</Texto>}
          </View>
          {!passou && <Acao titulo={tr('Tirar')} descricao={tr('Tirar {0} de {1}', e.nome, funcao)} parado={ocupado} aoTocar={() => tirar.mutate(e.id)} />}
        </View>
      ))}
      {!passou && (
        <>
          <Text style={estilos.secao} accessibilityRole="header">{tr('Quem pode entrar')}</Text>
          <Texto suave>{tr('Até 5 pessoas livres nesta data, quem tocou menos primeiro. {0}', rascunho ? tr('Quem você escalar fica em rascunho até publicar.') : tr('Quem você escalar recebe o aviso para confirmar.'))}</Texto>
          {livres.isPending && <ActivityIndicator color={cores.primaria} />}
          {livres.isError && <Texto>{livres.error.message}</Texto>}
          {livres.data?.itens.length === 0 && <Texto>{tr('Ninguém livre que toque isso. No encontro completo dá para escolher outra pessoa ou chamar alguém de fora.')}</Texto>}
          {livres.data?.itens.map((p) => (
            <View key={p.membroId} style={estilos.item}>
              <Avatar nome={p.nome} pixel={p.avatar} tamanho={36} />
              <View style={{ flex: 1 }}><Texto forte>{p.nome}</Texto><Texto suave>{p.motivo}</Texto></View>
              <Acao titulo={tr('Escalar')} descricao={tr('Escalar {0} em {1}', p.nome, funcao)} parado={ocupado} aoTocar={() => escalar.mutate(p.membroId)} />
            </View>
          ))}
        </>
      )}
      {passou && <Texto suave>{tr('Este encontro já passou. A chamada de quem veio fica no encontro completo.')}</Texto>}
      {erro && <Texto>{erro.message}</Texto>}
      <Botao secundario titulo={tr('Abrir o encontro completo')} onPress={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} />
    </Cartao>
  );
}

function Acao({ titulo, descricao, parado, aoTocar }: { titulo: string; descricao?: string; parado?: boolean; aoTocar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={descricao ?? titulo} disabled={parado} onPress={aoTocar}
      style={({ pressed }) => [estilos.acao, (pressed || parado) && { opacity: 0.6 }]}>
      <Text style={estilos.textoAcao}>{titulo}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  controles: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  seta: { width: 44, height: 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao, borderWidth: 2, borderColor: cores.campoBorda },
  setaTexto: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.primariaTexto, marginTop: -2 },
  mes: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto, minWidth: 190, textAlign: 'center' },
  linha: { flexDirection: 'row', alignItems: 'stretch', gap: espaco.p, paddingVertical: espaco.pp },
  comBorda: { borderTopWidth: 1, borderTopColor: cores.linha },
  colunaFuncao: { width: 112, justifyContent: 'center' },
  coluna: { flex: 1, minWidth: 128 },
  cabeca: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  encontro: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espaco.p },
  quando: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  funcao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 6 },
  nomeFuncao: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto, flexShrink: 1 },
  quadro: { flex: 1, minHeight: 44, borderRadius: raio.campo - 4, paddingHorizontal: espaco.p, paddingVertical: 6, justifyContent: 'center', gap: 2, borderWidth: 2, borderColor: 'transparent', backgroundColor: cores.fundo },
  quadroFalta: { backgroundColor: cores.ambarClaro },
  quadroEscolhido: { borderColor: cores.primaria },
  pessoa: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.texto },
  emRascunho: { fontStyle: 'italic', color: cores.textoSuave },
  confirmou: { fontFamily: fontes.textoForte },
  recusou: { color: cores.alerta, textDecorationLine: 'line-through' },
  falta: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.ambarTexto },
  vazio: { fontFamily: fontes.textoMedio, fontSize: 16, color: cores.textoSuave, textAlign: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 48 },
  secao: { fontFamily: fontes.titulo, fontSize: 16, color: cores.texto, marginTop: espaco.p },
  acao: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espaco.m, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  textoAcao: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
});
