import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { API_URL, api, baixarTexto } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { andarMes, cultosDoMes, diaCurto, minhasPendentes, limitesDoMes, mensagemDoMes, mesDe, nomeDoMes, porFuncao } from '@/lib/escala-mes';
import { nomeDoEvento } from '@/lib/evento';
import { useIgreja } from '@/lib/igreja-atual';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { fraseSemEscala } from '@/lib/ministerio/rascunho-dados';
import { PublicarRascunho } from '@/lib/ministerio/rascunho';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const MARCA = { confirmado: '✅', pendente: '⏳', recusado: '❌' } as const;

/** Todos os cultos e ensaios do mês numa tela, para conferir e mandar no grupo. */
export default function TelaEscalaMes() {
  const params = useLocalSearchParams<{ igrejaId?: string; mes?: string }>();
  const router = useRouter();
  const { token, igrejaId, igreja, lider } = useIgreja(params.igrejaId);
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const meuId = eu.data?.usuario.id;
  const [mes, setMes] = useState(() => {
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(params.mes ?? '');
    return m ? { ano: Number(m[1]), mes: Number(m[2]) - 1 } : mesDe(new Date());
  });
  const [filtro, setFiltro] = useState<'todos' | 'meus'>('todos');
  const [copiado, setCopiado] = useState(false);
  const { de, ate } = limitesDoMes(mes);
  const cultos = useQuery({
    queryKey: ['cultos-mes', igrejaId, de],
    queryFn: () => api.cultosDoPeriodo(token!, igrejaId!, de, ate),
    enabled: !!token && !!igrejaId,
  });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const [ministerioId, setMinisterioId] = useState<string>('todos');
  const doMinisterio = ministerioId === 'todos' ? null : ministerioId;
  const lista = cultos.data ? cultosDoMes(cultos.data.itens, mes, { meuId, soMeus: filtro === 'meus', ministerioId: doMinisterio }) : [];
  const pendentes = cultos.data ? minhasPendentes(cultosDoMes(cultos.data.itens, mes), meuId, new Date()) : [];
  const cliente = useQueryClient();
  const confirmarTodas = useMutation({
    mutationFn: async () => { for (const id of pendentes) await api.confirmarEscala(token!, igrejaId!, id, 'confirmado'); },
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: ['cultos-mes', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
    },
  });
  const atualizarMes = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['cultos-mes', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  ]);
  const preencher = useMutation({
    mutationFn: () => api.preencherMes(token!, igrejaId!, `${mes.ano}-${String(mes.mes + 1).padStart(2, '0')}`, doMinisterio ?? undefined),
    onSuccess: atualizarMes,
  });
  // Gente de outro ministério para a vaga sem ninguém: entra em rascunho, como o resto do mês.
  const [chamados, setChamados] = useState<Set<string>>(new Set());
  const chamarDeFora = useMutation({
    mutationFn: (p: { cultoId: string; membroId: string; funcao: string }) => api.escalar(token!, igrejaId!, p.cultoId, p.membroId, p.funcao, undefined, true),
    onSuccess: (_c, p) => { setChamados((s) => new Set(s).add(`${p.cultoId}:${p.funcao}`)); return atualizarMes(); },
  });
  const base = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const texto = () => mensagemDoMes(cultos.data ? cultosDoMes(cultos.data.itens, mes, { ministerioId: doMinisterio }) : [], mes, igreja?.nome, `${base}/escala-mes`);
  const copiar = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(texto()).catch(() => undefined);
      setCopiado(true);
    } else {
      await Share.share({ message: texto() }).catch(() => undefined);
    }
  };

  const codigoMes = `${mes.ano}-${String(mes.mes + 1).padStart(2, '0')}`;
  const caminho = (formato: 'csv' | 'html') =>
    `/v1/igrejas/${igrejaId}/escala-do-mes?mes=${codigoMes}&formato=${formato}${doMinisterio ? `&ministerioId=${doMinisterio}` : ''}`;
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  /** Só no navegador: baixa a planilha (abre no Excel) ou abre a folha e chama a impressão. */
  const planilha = async () => {
    setErroArquivo(null);
    try {
      const csv = await baixarTexto(token!, caminho('csv'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `escala-${codigoMes}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErroArquivo((e as Error).message); }
  };
  const imprimir = async () => {
    setErroArquivo(null);
    const janela = window.open('', '_blank'); // abre já no toque, senão o navegador bloqueia
    try {
      const folha = await baixarTexto(token!, caminho('html'));
      janela?.document.open(); janela?.document.write(folha); janela?.document.close();
    } catch (e) { janela?.close(); setErroArquivo((e as Error).message); }
  };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Escala do mês'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <View style={estilos.navMes}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Mês anterior')} onPress={() => { setMes(andarMes(mes, -1)); setCopiado(false); }} style={estilos.seta}>
          <Text style={estilos.setaTexto}>‹</Text>
        </Pressable>
        <Text style={estilos.mes} accessibilityRole="header">{nomeDoMes(mes)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Próximo mês')} onPress={() => { setMes(andarMes(mes, 1)); setCopiado(false); }} style={estilos.seta}>
          <Text style={estilos.setaTexto}>›</Text>
        </Pressable>
      </View>
      <Pilulas opcoes={[{ valor: 'todos', rotulo: tr('Todos') }, { valor: 'meus', rotulo: tr('Só onde eu toco') }]} valor={filtro} aoEscolher={setFiltro} />
      {(ministerios.data?.itens.length ?? 0) > 1 && (
        <Pilulas opcoes={[{ valor: 'todos', rotulo: tr('Todos os ministérios') }, ...ministerios.data!.itens.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
          valor={ministerioId} aoEscolher={setMinisterioId} />
      )}
      {pendentes.length > 0 && (
        <Cartao destaque titulo={pendentes.length === 1 ? tr('Falta você responder 1 escala') : tr('Faltam {0} escalas suas sem resposta', pendentes.length)}>
          <Texto claro>{tr('Se pode ir em todas, confirma de uma vez. Se não pode em alguma, abre o culto e responde lá.')}</Texto>
          {confirmarTodas.isError && <Texto claro>{confirmarTodas.error.message}</Texto>}
          <Botao variante="ambar" titulo={pendentes.length === 1 ? tr('Confirmar') : tr('Confirmar as {0}', pendentes.length)}
            onPress={() => confirmarTodas.mutate()} carregando={confirmarTodas.isPending} />
        </Cartao>
      )}
      {lider && cultos.isSuccess && lista.some((c) => new Date(c.data) > new Date()) && (
        <Cartao titulo={tr('Montar o mês pelo rodízio')}>
          <Texto suave>{tr('Preenche as vagas que faltam em cada encontro, de quem está livre e tocou menos. Fica em rascunho até você publicar.')}</Texto>
          {preencher.isSuccess && (
            <Texto>{preencher.data.escalados === 0
              ? tr('Nada para preencher: as vagas já estão cheias ou ninguém está livre.')
              : `✓ ${preencher.data.escalados} ${preencher.data.escalados === 1 ? tr('pessoa entrou') : tr('pessoas entraram')} ${tr('em')} ${preencher.data.encontros} ${preencher.data.encontros === 1 ? tr('encontro') : tr('encontros')}.`
                + (preencher.data.vagasSemGente ? ` ${preencher.data.vagasSemGente} ${preencher.data.vagasSemGente === 1 ? tr('vaga ficou') : tr('vagas ficaram')} ${tr('sem ninguém livre.')}` : '')}</Texto>
          )}
          {preencher.isSuccess && (preencher.data.semGente ?? []).map((f) => (
            <View key={f.cultoId} style={{ gap: 4 }}>
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/culto/[id]', params: { id: f.cultoId, igrejaId: igrejaId! } })}>
                <Texto suave>{tr('Falta {0} em {1}: toque para chamar alguém de fora.', f.funcoes.map((x) => tr(x)).join(', '), diaCurto(f.data))}</Texto>
              </Pressable>
              {(f.deFora ?? []).filter((d) => !chamados.has(`${f.cultoId}:${d.funcao}`)).map((d) => (
                <Botao key={`${d.funcao}-${d.membroId}`} secundario titulo={tr('{0}: chamar {1} (de outro ministério)', tr(d.funcao), d.nome.split(' ')[0])}
                  carregando={chamarDeFora.isPending && chamarDeFora.variables?.membroId === d.membroId && chamarDeFora.variables?.cultoId === f.cultoId}
                  onPress={() => chamarDeFora.mutate({ cultoId: f.cultoId, membroId: d.membroId, funcao: d.funcao })} />
              ))}
            </View>
          ))}
          {preencher.isSuccess && (preencher.data.fixosFora ?? []).map((f) => (
            <Texto key={`${f.cultoId}-${f.nome}-${f.funcao}`} suave>{tr('📌 {0} tem lugar fixo em {1} em {2}, mas não entrou: {3}', f.nome.split(' ')[0], tr(f.funcao), diaCurto(f.data), f.motivo === 'nao_pode' ? tr('marcou que não pode.') : tr('chegou no limite do mês, está em outro encontro perto ou a vaga já estava ocupada.'))}</Texto>
          ))}
          {preencher.isSuccess && (preencher.data.abaixoDoMinimo ?? []).map((p) => (
            <Texto key={p.membroId} suave>{tr('🙋 {0} pediu para tocar pelo menos {1} por mês e ficou com {2} em {3}. Vale ver onde dá para pôr.', p.nome.split(' ')[0], p.min === 1 ? tr('1 vez') : tr('{0} vezes', p.min), p.tem, nomeDoMes(mes))}</Texto>
          ))}
          {chamarDeFora.isError && <Texto>{chamarDeFora.error.message}</Texto>}
          {preencher.isError && <Texto>{preencher.error.message}</Texto>}
          <Botao secundario titulo={tr('Preencher as vagas de {0}', nomeDoMes(mes))} onPress={() => preencher.mutate()} carregando={preencher.isPending} />
          <PublicarRascunho cultos={lista} igrejaId={igrejaId!} token={token!} aoPublicar={atualizarMes} />
        </Cartao>
      )}
      {cultos.isError && <Texto>{cultos.error.message}</Texto>}
      {cultos.isSuccess && lista.length === 0 && (
        <TicoDiz>{filtro === 'meus' ? tr('Você não está escalado neste mês. Aproveita pra treinar o repertório.') : tr('Nada marcado neste mês ainda.')}</TicoDiz>
      )}
      {lista.map((c) => {
        const funcoes = porFuncao(c, meuId);
        return (
          <Pressable key={c.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId: igrejaId! } })}>
            <Cartao titulo={diaCurto(c.data)} acao={<Etiqueta tom={c.tipo === 'culto' ? 'neutro' : 'marca'}>{nomeDoEvento(c)}</Etiqueta>}>
              {c.local && <Texto suave>{c.local}</Texto>}
              {funcoes.length === 0 && !c.escalaEmRascunho && <Texto suave>{tr('Escala ainda não montada.')}</Texto>}
              {c.escalaEmRascunho && <Texto suave>{c.escala.some((e) => e.rascunho) ? tr('Tem gente em rascunho, ainda não publicada.') : fraseSemEscala(c)}</Texto>}
              {funcoes.map((f) => (
                <View key={f.funcao} style={estilos.funcao}>
                  <Text style={estilos.nomeFuncao}>{tr(f.funcao)}</Text>
                  <View style={estilos.pessoas}>
                    {f.pessoas.map((p, k) => (
                      <Text key={k} style={[estilos.pessoa, p.eu && estilos.eu]}>{`${MARCA[p.confirmacao]} ${p.nome.split(' ')[0]}`}</Text>
                    ))}
                  </View>
                </View>
              ))}
              {c.repertorio.length > 0 && <Texto suave>{`${c.repertorio.length} ${c.repertorio.length === 1 ? tr('música') : tr('músicas')}`}</Texto>}
            </Cartao>
          </Pressable>
        );
      })}
      {cultos.isSuccess && cultosDoMes(cultos.data.itens, mes, { ministerioId: doMinisterio }).length > 0 && (
        <Cartao titulo={tr('Mandar para a banda')}>
          <Botao titulo={tr('Mandar no grupo do WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(texto()))} />
          <Botao secundario titulo={copiado ? tr('Texto copiado ✓') : Platform.OS === 'web' ? tr('Copiar o texto') : tr('Compartilhar')} onPress={() => void copiar()} />
          {Platform.OS === 'web' && token && igrejaId && (
            <>
              <Botao secundario titulo={tr('Imprimir para o mural')} onPress={() => void imprimir()} />
              <Botao secundario titulo={tr('Baixar planilha (Excel)')} onPress={() => void planilha()} />
            </>
          )}
          {erroArquivo && <Texto>{erroArquivo}</Texto>}
        </Cartao>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  navMes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seta: { width: 44, height: 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao, borderWidth: 2, borderColor: cores.campoBorda },
  setaTexto: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.primariaTexto, marginTop: -2 },
  mes: { fontFamily: fontes.titulo, fontSize: 22, color: cores.texto },
  funcao: { flexDirection: 'row', gap: espaco.p, alignItems: 'flex-start' },
  nomeFuncao: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave, width: 84 },
  pessoas: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pessoa: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto },
  eu: { fontFamily: fontes.textoForte, color: cores.primariaTexto },
});
