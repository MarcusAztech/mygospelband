import { tr, LOCALE } from '@/lib/idioma';
import { EMOJIS_REACAO, type EmojiReacao, type EnqueteDaMensagem, juntarMensagens, type MensagemConversa, type PaginaConversa, partesComArroba, partesDaBusca, quemReagiu } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { pressionado } from '@/lib/acessivel';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { AcoesDaMensagem } from '@/lib/ministerio/denuncia';
import { marcarLida } from '@/lib/ministerio/conversa-lida';
import { EnqueteNaConversa, MontarEnquete } from '@/lib/ministerio/enquete';
import { ProximoNaConversa } from '@/lib/ministerio/proximo-conversa';
import { iconeDoLink } from '@/lib/ministerio/links';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const hora = (iso: string) => new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
const dia = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { weekday: 'long', day: '2-digit', month: '2-digit' });

/** Conversa do ministério: só quem é do ministério (e a liderança) lê e escreve. Atualiza sozinha a cada 5 segundos. */
export default function TelaConversa() {
  const params = useLocalSearchParams<{ id: string; igrejaId?: string; enquetes?: string }>();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const ministerioId = params.id;
  const cliente = useQueryClient();
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const esteMinisterio = ministerios.data?.itens.find((m) => m.id === ministerioId);
  const nome = esteMinisterio?.nome ?? tr('Conversa');
  const links = esteMinisterio?.links ?? [];
  const chave = ['conversa', ministerioId];
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const papel = eu.data?.igrejas.find((i) => i.id === igrejaId)?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const q = useQuery({
    queryKey: chave, queryFn: () => api.conversa(token!, igrejaId!, ministerioId),
    enabled: !!token && !!igrejaId && !!ministerioId, refetchInterval: 5000,
  });
  // Páginas mais antigas que a pessoa pediu para ver (o polling só traz as últimas 50).
  const [antigas, setAntigas] = useState<MensagemConversa[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [texto, setTexto] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const [respondendo, setRespondendo] = useState<MensagemConversa | null>(null);
  const [editando, setEditando] = useState<MensagemConversa | null>(null);
  const [enquete, setEnquete] = useState<string[] | null>(null);
  const [multipla, setMultipla] = useState(false);
  const [prazo, setPrazo] = useState(0);
  const opcoesProntas = (enquete ?? []).map((o) => o.trim()).filter(Boolean);
  const rolagem = useRef<ScrollViewInstance>(null);
  const silenciados = q.data?.silenciados ?? [];
  const itens = useMemo(() => {
    const calados = new Set(q.data?.silenciados.map((s) => s.id));
    return juntarMensagens(antigas, q.data?.itens ?? []).filter((m) => !m.autor || !calados.has(m.autor.id));
  }, [antigas, q.data]);
  const antes = cursor === undefined ? q.data?.antes ?? null : cursor;
  const ultima = itens.at(-1);

  useEffect(() => { if (ultima) void marcarLida(ministerioId, ultima.criadoEm); }, [ministerioId, ultima?.id]);

  const mais = useMutation({
    mutationFn: () => api.conversa(token!, igrejaId!, ministerioId, { antes: antes! }),
    onSuccess: (r) => { setAntigas((a) => juntarMensagens(a, r.itens)); setCursor(r.antes); },
  });
  const mandar = useMutation({
    mutationFn: () => api.mandarMensagem(token!, igrejaId!, ministerioId, texto.trim(), respondendo?.id,
      enquete ? { opcoes: opcoesProntas, multipla, ...(prazo ? { prazoHoras: prazo } : {}) } : undefined),
    onSuccess: (m) => {
      setTexto(''); setRespondendo(null); setEnquete(null); setMultipla(false); setPrazo(0);
      cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, itens: juntarMensagens(v.itens, [m]) } : v);
      void cliente.invalidateQueries({ queryKey: ['conversas', igrejaId] });
      setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 50);
    },
  });
  const editar = useMutation({
    mutationFn: () => api.editarMensagem(token!, igrejaId!, editando!.id, texto.trim()),
    onSuccess: (m) => {
      setTexto(''); setEditando(null);
      const trocar = (lista: MensagemConversa[]) => lista.map((x) => (x.id === m.id ? { ...x, ...m } : x));
      setAntigas(trocar);
      cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, itens: trocar(v.itens) } : v);
    },
  });
  const trocarEnquete = (id: string, e: EnqueteDaMensagem) => {
    const trocar = (lista: MensagemConversa[]) => lista.map((x) => (x.id === id ? { ...x, enquete: e } : x));
    setAntigas(trocar);
    cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, itens: trocar(v.itens) } : v);
    void cliente.invalidateQueries({ queryKey: ['enquetes-sem-voto'] });
  };
  const comecarEdicao = (m: MensagemConversa) => { setEditando(m); setRespondendo(null); setTexto(m.texto ?? ''); setAberta(null); };
  const cancelarEdicao = () => { setEditando(null); setTexto(''); };
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarMensagem(token!, igrejaId!, id),
    onSuccess: (_r, id) => {
      setAberta(null);
      setAntigas((a) => a.map((m) => m.id === id ? { ...m, texto: null, apagada: true, podeApagar: false } : m));
      void cliente.invalidateQueries({ queryKey: chave });
    },
  });

  const silenciar = useMutation({
    mutationFn: (v: { id: string; silenciado: boolean }) => api.silenciar(token!, igrejaId!, v.id, v.silenciado),
    onSuccess: async (_r, v) => {
      setAberta(null);
      // As antigas foram buscadas sem quem estava silenciado: ao voltar a ver, busca de novo.
      if (!v.silenciado) { setAntigas([]); setCursor(undefined); }
      await cliente.invalidateQueries({ queryKey: chave });
      void cliente.invalidateQueries({ queryKey: ['conversas', igrejaId] });
    },
  });

  const reagir = useMutation({
    mutationFn: (v: { id: string; emoji: EmojiReacao }) => api.reagir(token!, igrejaId!, v.id, v.emoji),
    onSuccess: (r) => {
      const trocar = (m: MensagemConversa) => m.id === r.mensagemId ? { ...m, reacoes: r.reacoes } : m;
      setAntigas((a) => a.map(trocar));
      cliente.setQueryData<PaginaConversa>(chave, (p) => p && { ...p, itens: p.itens.map(trocar) });
    },
  });
  const salvar = useMutation({
    mutationFn: (v: { id: string; salva: boolean }) => api.salvarMensagem(token!, igrejaId!, v.id, v.salva),
    onSuccess: (r, v) => {
      const trocar = (m: MensagemConversa) => m.id === v.id ? { ...m, salva: r.salva || undefined } : m;
      setAntigas((a) => a.map(trocar));
      cliente.setQueryData<PaginaConversa>(chave, (p) => p && { ...p, itens: p.itens.map(trocar) });
      void cliente.invalidateQueries({ queryKey: ['salvas', igrejaId] });
      setAberta(null);
    },
  });
  const fixar = useMutation({
    mutationFn: (mensagemId: string | null) => api.fixarMensagem(token!, igrejaId!, ministerioId, mensagemId),
    onSuccess: (r) => { setAberta(null); cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, fixada: r.fixada } : v); },
  });
  const fixada = q.data?.fixada ?? null;

  // Busca: abre pela lupa no topo; com 2 letras ou mais, mostra as mensagens que têm o termo no lugar da conversa.
  const [buscando, setBuscando] = useState(false);
  const [termo, setTermo] = useState('');
  const [termoAtrasado, setTermoAtrasado] = useState('');
  useEffect(() => { const t = setTimeout(() => setTermoAtrasado(termo.trim()), 350); return () => clearTimeout(t); }, [termo]);
  const busca = useQuery({
    queryKey: ['conversa-busca', ministerioId, termoAtrasado], queryFn: () => api.buscarNaConversa(token!, igrejaId!, ministerioId, termoAtrasado),
    enabled: buscando && termoAtrasado.length >= 2 && !!token && !!igrejaId,
  });

  // Enquetes: o 📊 no topo mostra as enquetes desta conversa (abertas primeiro) para votar sem rolar a conversa.
  const [vendoEnquetes, setVendoEnquetes] = useState(params.enquetes === '1');
  const chaveEnquetes = ['conversa-enquetes', ministerioId];
  const enquetes = useQuery({
    queryKey: chaveEnquetes, queryFn: () => api.enquetesDaConversa(token!, igrejaId!, ministerioId),
    enabled: vendoEnquetes && !!token && !!igrejaId,
  });
  const repetirEnquete = (pergunta: string, opcoes: string[], multiplas: boolean) => {
    setEditando(null); setRespondendo(null); setTexto(pergunta); setEnquete(opcoes); setMultipla(multiplas);
  };
  const votouNaLista = (id: string, e: EnqueteDaMensagem) => {
    cliente.setQueryData(chaveEnquetes, (v: typeof enquetes.data) => v ? { itens: v.itens.map((x) => (x.id === id ? { ...x, enquete: e } : x)) } : v);
    trocarEnquete(id, e);
  };

  const [escolherSilencio, setEscolherSilencio] = useState(false);
  const aviso = useMutation({
    mutationFn: (v: { ligado: boolean; horas?: number }) => api.avisoDaConversa(token!, igrejaId!, ministerioId, v.ligado, v.horas),
    onSuccess: (r) => { setEscolherSilencio(false); cliente.setQueryData(chave, (v: typeof q.data) => v ? { ...v, avisoNoCelular: r.ligado, avisoVoltaEm: r.voltaEm } : v); },
  });
  const avisando = aviso.isPending ? aviso.variables.ligado : q.data?.avisoNoCelular;
  const voltaEm = aviso.isPending ? null : q.data?.avisoVoltaEm;

  return (
    <View style={estilos.tela}>
      <Stack.Screen options={{
        headerShown: true, title: nome, headerLeft: () => <BotaoVoltar para="/conversas" />,
        // Só quem é do ministério recebe aviso desta conversa no celular.
        headerRight: () => (
          <View style={{ flexDirection: 'row' }}>
            <Pressable accessibilityRole="button" aria-expanded={vendoEnquetes} onPress={() => { setVendoEnquetes(!vendoEnquetes); setBuscando(false); }}
              accessibilityLabel={vendoEnquetes ? tr('Fechar as enquetes') : tr('Ver as enquetes desta conversa')} style={{ paddingHorizontal: 12 }}>
              <Text style={{ fontSize: 20 }}>{vendoEnquetes ? '✕' : '📊'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" aria-expanded={buscando} onPress={() => { setBuscando(!buscando); setTermo(''); setVendoEnquetes(false); }}
              accessibilityLabel={buscando ? tr('Fechar a busca') : tr('Buscar na conversa')} style={{ paddingHorizontal: 12 }}>
              <Text style={{ fontSize: 20 }}>{buscando ? '✕' : '🔍'}</Text>
            </Pressable>
            {avisando != null && (
          <Pressable accessibilityRole="switch" aria-checked={avisando} aria-expanded={avisando ? escolherSilencio : undefined}
            onPress={() => (avisando ? setEscolherSilencio(!escolherSilencio) : aviso.mutate({ ligado: true }))}
            accessibilityLabel={avisando ? tr('Desligar o aviso desta conversa no celular') : tr('Ligar o aviso desta conversa no celular')}
            style={{ paddingHorizontal: 12 }}>
            <Text style={{ fontSize: 20 }}>{avisando ? '🔔' : '🔕'}</Text>
          </Pressable>
            )}
          </View>
        ),
      }} />
      {escolherSilencio && avisando && (
        <View style={estilos.silencio} accessibilityLabel={tr('Desligar o aviso por quanto tempo?')}>
          <Text style={estilos.silencioTitulo}>{tr('Desligar o aviso por:')}</Text>
          {([[tr('1 hora'), 1], [tr('8 horas'), 8], [tr('1 dia'), 24], [tr('1 semana'), 168], [tr('Até eu ligar'), 0]] as const).map(([rotulo, horas]) => (
            <Pressable key={rotulo} accessibilityRole="button" onPress={() => aviso.mutate({ ligado: false, ...(horas ? { horas } : {}) })} style={estilos.silencioOpcao}>
              <Text style={estilos.silencioTexto}>{rotulo}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {avisando === false && <Texto suave>{voltaEm
        ? tr('  🔕 Aviso desligado até {0}. Quem chamar você por @nome ainda avisa.', new Date(voltaEm).toLocaleString(LOCALE, { weekday: 'short', hour: '2-digit', minute: '2-digit' }))
        : tr('  🔕 Aviso desta conversa desligado no seu celular. Toque no sino para ligar.')}</Texto>}
      {buscando && (
        <View style={estilos.busca}>
          <Campo value={termo} onChangeText={setTermo} autoFocus accessibilityLabel={tr('Buscar na conversa')} placeholder={tr('Buscar: ensaio, capotraste, horário…')} maxLength={100} />
          {termoAtrasado.length >= 2 && busca.isPending && <ActivityIndicator color={cores.primaria} />}
          {busca.isError && <Texto>{busca.error.message}</Texto>}
          {busca.isSuccess && busca.data.itens.length === 0 && <Texto suave>{tr('Nada com "{0}" nesta conversa.', busca.data.termo)}</Texto>}
          {busca.isSuccess && busca.data.itens.length > 0 && (
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: espaco.p }} accessibilityLiveRegion="polite">
              <Texto suave>{busca.data.itens.length === 30 ? tr('As 30 mais novas:') : tr('{0} encontrada{1}:', busca.data.itens.length, busca.data.itens.length > 1 ? tr('s') : '')}</Texto>
              {busca.data.itens.map((m) => (
                <View key={m.id} style={estilos.achada}>
                  <Text style={estilos.hora}>{`${m.minha ? tr('Você') : m.autor?.nome ?? tr('Conta removida')} · ${dia(m.criadoEm)} ${hora(m.criadoEm)}`}</Text>
                  <Text style={estilos.texto}>
                    {partesDaBusca(m.texto ?? '', busca.data.termo).map((p, i) => <Text key={i} style={p.achou ? estilos.achou : undefined}>{p.texto}</Text>)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      )}
      {vendoEnquetes && (
        <View style={estilos.busca}>
          {enquetes.isPending && <ActivityIndicator color={cores.primaria} />}
          {enquetes.isError && <Texto>{enquetes.error.message}</Texto>}
          {enquetes.isSuccess && enquetes.data.itens.length === 0 && <Texto suave>{tr('Nenhuma enquete nesta conversa ainda. Faça uma pelo 📊 da caixa de escrever.')}</Texto>}
          {enquetes.isSuccess && enquetes.data.itens.length > 0 && (
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: espaco.m }}>
              {enquetes.data.itens.map((m) => (
                <View key={m.id} style={estilos.achada}>
                  <Text style={estilos.hora}>{`${m.minha ? tr('Você') : m.autor?.nome ?? tr('Conta removida')} · ${dia(m.criadoEm)} ${hora(m.criadoEm)}`}</Text>
                  <Text style={estilos.texto}>{m.texto}</Text>
                  {m.enquete && token && igrejaId && <EnqueteNaConversa mensagem={m} token={token} igrejaId={igrejaId} aoVotar={(e) => votouNaLista(m.id, e)}
                    aoRepetir={(...a) => { setVendoEnquetes(false); repetirEnquete(...a); }} />}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      )}
      {!buscando && !vendoEnquetes && token && igrejaId && <ProximoNaConversa igrejaId={igrejaId} ministerioId={ministerioId} token={token} />}
      {!buscando && !vendoEnquetes && links.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={tr('Links do ministério')}
          contentContainerStyle={{ gap: espaco.p, paddingHorizontal: espaco.m, paddingVertical: espaco.p }} style={{ flexGrow: 0, flexShrink: 0, minHeight: 60, backgroundColor: cores.fundo }}>
          {links.map((l) => (
            <Pressable key={l.url} accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', l.titulo)} onPress={() => void Linking.openURL(l.url)}
              style={[estilos.reacao, estilos.reacaoGrande]}>
              <Text style={estilos.reacaoTexto} numberOfLines={1}>{`${iconeDoLink(l.url)} ${l.titulo}`}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {fixada && (
        <View style={estilos.fixada} accessibilityLabel={tr('Mensagem fixada por {0}: {1}', fixada.autor?.nome ?? tr('alguém'), fixada.texto)}>
          <Text style={estilos.fixadaTexto} numberOfLines={3}>
            <Text style={estilos.autor}>{`📌 ${fixada.autor?.nome.split(' ')[0] ?? tr('Fixada')}: `}</Text>{fixada.texto}
          </Text>
          {lider && <Botao secundario titulo={tr('Tirar')} onPress={() => fixar.mutate(null)} carregando={fixar.isPending && fixar.variables === null} />}
        </View>
      )}
      {fixar.isError && <Texto>{fixar.error.message}</Texto>}
      <ScrollView ref={rolagem} contentContainerStyle={estilos.lista}
        onContentSizeChange={() => { if (!mais.isPending) rolagem.current?.scrollToEnd({ animated: false }); }}>
        {q.isPending && <ActivityIndicator color={cores.primaria} />}
        {q.isError && <TicoDiz humor="desconfiado">{q.error.message}</TicoDiz>}
        {antes && <Botao secundario titulo={tr('Ver mensagens anteriores')} onPress={() => mais.mutate()} carregando={mais.isPending} />}
        {silenciados.map((s) => (
          <View key={s.id} style={estilos.confirmar}>
            <Texto suave>{tr('Você silenciou {0}.', s.nome)}</Texto>
            <Botao secundario titulo={tr('Voltar a ver')} onPress={() => silenciar.mutate({ id: s.id, silenciado: false })}
              carregando={silenciar.isPending && silenciar.variables.id === s.id} />
          </View>
        ))}
        {silenciar.isError && <Texto>{silenciar.error.message}</Texto>}
        {q.isSuccess && itens.length === 0 && silenciados.length === 0 && (
          <TicoDiz>{tr('Conversa nova em folha. Só quem é do {0} e a liderança veem o que for escrito aqui.', nome)}</TicoDiz>
        )}
        {itens.map((m, i) => {
          const anterior = itens[i - 1];
          const novoDia = !anterior || dia(anterior.criadoEm) !== dia(m.criadoEm);
          const temAcoes = m.podeApagar || (!m.minha && !m.apagada) || (lider && !m.apagada);
          const mesmoAutor = !novoDia && anterior?.autor?.id === m.autor?.id && !anterior?.apagada;
          return (
            <View key={m.id}>
              {novoDia && <Text style={estilos.dia}>{dia(m.criadoEm)}</Text>}
              <View style={[estilos.linha, m.minha && estilos.linhaMinha]}>
                {!m.minha && (mesmoAutor ? <View style={{ width: 30 }} /> : <Avatar nome={m.autor?.nome ?? '?'} pixel={m.autor?.avatar ?? null} tamanho={30} />)}
                <Pressable
                  accessibilityRole={temAcoes ? 'button' : undefined} aria-expanded={temAcoes ? aberta === m.id : undefined}
                  accessibilityLabel={`${m.minha ? tr('Você') : m.autor?.nome ?? tr('Alguém')}, ${hora(m.criadoEm)}: ${m.apagada ? tr('mensagem apagada') : m.texto}`}
                  accessibilityHint={!temAcoes ? undefined : m.minha ? (lider ? tr('Toque para reagir, apagar ou fixar') : tr('Toque para reagir ou apagar')) : lider ? tr('Toque para reagir, apagar, fixar ou silenciar') : tr('Toque para reagir, denunciar ou silenciar')}
                  disabled={!temAcoes} onPress={() => setAberta(aberta === m.id ? null : m.id)}
                  style={[estilos.balao, m.minha ? estilos.balaoMeu : estilos.balaoOutro]}>
                  {!m.minha && !mesmoAutor && <Text style={estilos.autor}>{m.autor?.nome ?? tr('Conta removida')}</Text>}
                  {m.respostaA && !m.apagada && (
                    <View style={[estilos.citacao, m.minha && estilos.citacaoMinha]}>
                      <Text style={[estilos.citacaoAutor, m.minha && estilos.textoMeu]}>{m.respostaA.autor ?? tr('Mensagem')}</Text>
                      <Text numberOfLines={2} style={[estilos.citacaoTexto, m.minha && estilos.textoMeu, !m.respostaA.texto && estilos.apagada]}>
                        {m.respostaA.texto ?? tr('Mensagem indisponível')}
                      </Text>
                    </View>
                  )}
                  <Text style={[estilos.texto, m.minha && estilos.textoMeu, m.apagada && estilos.apagada]}>
                    {m.apagada ? tr('Mensagem apagada') : partesComArroba(m.texto ?? '').map((p, i) => <Text key={i} style={p.arroba ? estilos.arroba : undefined}>{p.texto}</Text>)}
                  </Text>
                  <Text style={[estilos.hora, m.minha && estilos.horaMinha]}>{`${hora(m.criadoEm)}${m.editadaEm && !m.apagada ? tr(' · editada') : ''}`}</Text>
                </Pressable>
              </View>
              {!m.apagada && m.enquete && (
                <EnqueteNaConversa mensagem={m} token={token!} igrejaId={igrejaId!} aoVotar={(e) => trocarEnquete(m.id, e)}
                  aoContarResultado={(t) => { setEditando(null); setEnquete(null); setRespondendo(m); setTexto(t); }}
                  aoRepetir={repetirEnquete} />
              )}
              {!m.apagada && !!m.reacoes?.length && (
                <View style={[estilos.reacoes, m.minha ? estilos.linhaMinha : { paddingLeft: 38 }]}>
                  {m.reacoes.map((r) => (
                    <Pressable key={r.emoji} accessibilityRole="button" {...pressionado(r.eu)}
                      accessibilityLabel={`${r.emoji} ${r.total}: ${quemReagiu(r)}`} accessibilityHint={r.eu ? tr('Toque para tirar a sua') : tr('Toque para reagir também')}
                      onPress={() => reagir.mutate({ id: m.id, emoji: r.emoji })} style={[estilos.reacao, r.eu && estilos.reacaoMinha]}>
                      <Text style={estilos.reacaoTexto}>{`${r.emoji} ${r.total}`}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {aberta === m.id && !m.apagada && (
                <View style={[estilos.reacoes, m.minha && estilos.linhaMinha]} accessibilityLabel={tr('Reagir ou responder')}>
                  {EMOJIS_REACAO.map((e) => {
                    const minha = m.reacoes?.some((r) => r.emoji === e && r.eu) ?? false;
                    return (
                      <Pressable key={e} accessibilityRole="button" accessibilityLabel={tr('Reagir com {0}', e)} {...pressionado(minha)}
                        onPress={() => { reagir.mutate({ id: m.id, emoji: e }); setAberta(null); }} style={[estilos.reacao, estilos.reacaoGrande, minha && estilos.reacaoMinha]}>
                        <Text style={estilos.reacaoEmoji}>{e}</Text>
                      </Pressable>
                    );
                  })}
                  <Pressable accessibilityRole="button" accessibilityLabel={tr('Responder a esta mensagem')}
                    onPress={() => { setRespondendo(m); setEditando(null); setAberta(null); }} style={[estilos.reacao, estilos.reacaoGrande]}>
                    <Text style={estilos.reacaoTexto}>{tr('↩ Responder')}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={m.salva ? tr('Tirar dos guardados') : tr('Guardar esta mensagem para achar depois')}
                    {...pressionado(!!m.salva)} disabled={salvar.isPending} onPress={() => salvar.mutate({ id: m.id, salva: !m.salva })} style={[estilos.reacao, estilos.reacaoGrande, m.salva && estilos.reacaoMinha]}>
                    <Text style={estilos.reacaoTexto}>{m.salva ? tr('🔖 Guardada') : tr('🔖 Guardar')}</Text>
                  </Pressable>
                </View>
              )}
              {reagir.isError && reagir.variables?.id === m.id && <Texto>{reagir.error.message}</Texto>}
              {aberta === m.id && !m.minha && !m.apagada && (
                <AcoesDaMensagem mensagem={m} igrejaId={igrejaId!} token={token!} fechar={() => setAberta(null)}
                  apagar={() => apagar.mutate(m.id)} apagando={apagar.isPending}
                  silenciar={() => silenciar.mutate({ id: m.autor!.id, silenciado: true })} silenciando={silenciar.isPending}
                  fixar={lider && fixada?.id !== m.id ? () => fixar.mutate(m.id) : undefined} fixando={fixar.isPending} />
              )}
              {aberta === m.id && m.minha && (
                <View style={[estilos.confirmar, m.minha && { justifyContent: 'flex-end' }]}>
                  {m.podeEditar && !m.apagada && <Botao secundario titulo={tr('✏️ Corrigir')} onPress={() => comecarEdicao(m)} />}
                  <Texto>{tr('Apagar esta mensagem?')}</Texto>
                  <Botao variante="ambar" titulo={tr('Apagar')} onPress={() => apagar.mutate(m.id)} carregando={apagar.isPending} />
                  {lider && fixada?.id !== m.id && <Botao secundario titulo={tr('📌 Fixar no topo')} onPress={() => fixar.mutate(m.id)} carregando={fixar.isPending} />}
                  <Botao secundario titulo={tr('Não')} onPress={() => setAberta(null)} />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      {editando && (
        <View style={estilos.respondendo}>
          <View style={{ flex: 1 }}>
            <Texto forte>{tr('Corrigindo a sua mensagem')}</Texto>
            <Text numberOfLines={1} style={estilos.citacaoTexto}>{editando.texto ?? ''}</Text>
          </View>
          <Botao secundario titulo={tr('Cancelar')} onPress={cancelarEdicao} />
        </View>
      )}
      {respondendo && (
        <View style={estilos.respondendo}>
          <View style={{ flex: 1 }}>
            <Texto forte>{tr('Respondendo a {0}', respondendo.minha ? tr('você') : respondendo.autor?.nome ?? tr('mensagem'))}</Texto>
            <Text numberOfLines={1} style={estilos.citacaoTexto}>{respondendo.texto ?? ''}</Text>
          </View>
          <Botao secundario titulo={tr('Cancelar')} onPress={() => setRespondendo(null)} />
        </View>
      )}
      {enquete && !editando && <MontarEnquete opcoes={enquete} setOpcoes={setEnquete} multipla={multipla} setMultipla={setMultipla} prazo={prazo} setPrazo={setPrazo} />}
      <View style={estilos.escrever}>
        {!editando && (
          <Pressable accessibilityRole="button" accessibilityLabel={enquete ? tr('Tirar a enquete') : tr('Fazer uma enquete')} {...pressionado(!!enquete)}
            onPress={() => setEnquete(enquete ? null : ['', ''])} style={estilos.botaoEnquete}>
            <Text style={estilos.reacaoEmoji}>📊</Text>
          </Pressable>
        )}
        <Campo value={texto} onChangeText={setTexto} multiline maxLength={2000} accessibilityLabel={tr('Mensagem')}
          placeholder={lider ? tr('Escreva… (@nome chama alguém; @escala chama quem está no próximo encontro)') : tr('Escreva para o ministério… (@nome chama alguém)')} style={estilos.campo} />
        {editando
          ? <Botao titulo={tr('Salvar')} onPress={() => editar.mutate()} carregando={editar.isPending} desabilitado={!texto.trim()} />
          : <Botao titulo={tr('Enviar')} onPress={() => mandar.mutate()} carregando={mandar.isPending} desabilitado={!texto.trim() || (!!enquete && opcoesProntas.length < 2)} />}
      </View>
      {mandar.isError && <View style={estilos.erro}><Texto>{mandar.error.message}</Texto></View>}
      {editar.isError && <View style={estilos.erro}><Texto>{editar.error.message}</Texto></View>}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  arroba: { fontFamily: fontes.textoForte, textDecorationLine: 'underline' },
  busca: { gap: espaco.p, padding: espaco.m, backgroundColor: cores.fundo, width: '100%', maxWidth: 720, alignSelf: 'center' },
  achada: { backgroundColor: cores.cartao, borderRadius: raio.cartao, padding: 10, gap: 2 },
  achou: { fontFamily: fontes.textoForte, backgroundColor: cores.ambarClaro },
  fixada: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingHorizontal: espaco.m, paddingVertical: espaco.p, backgroundColor: cores.cartao, width: '100%', maxWidth: 720, alignSelf: 'center' },
  fixadaTexto: { flex: 1, fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.texto },
  lista: { padding: espaco.m, gap: 6, maxWidth: 720, width: '100%', alignSelf: 'center' },
  dia: { alignSelf: 'center', fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, marginVertical: espaco.p, textTransform: 'capitalize' },
  linha: { flexDirection: 'row', alignItems: 'flex-end', gap: espaco.p },
  linhaMinha: { justifyContent: 'flex-end' },
  balao: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: raio.cartao, gap: 2 },
  balaoMeu: { backgroundColor: cores.primaria, borderBottomRightRadius: 4 },
  balaoOutro: { backgroundColor: cores.cartao, borderBottomLeftRadius: 4 },
  autor: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.primariaTexto },
  texto: { fontFamily: fontes.texto, fontSize: 16, lineHeight: 22, color: cores.texto },
  textoMeu: { color: cores.sobrePrimaria },
  apagada: { fontStyle: 'italic', opacity: 0.7 },
  hora: { fontFamily: fontes.textoMedio, fontSize: 11, color: cores.textoSuave, alignSelf: 'flex-end' },
  horaMinha: { color: cores.sobrePrimaria, opacity: 0.8 },
  citacao: { borderLeftWidth: 3, borderLeftColor: cores.primaria, paddingLeft: 8, paddingVertical: 2, marginBottom: 2, opacity: 0.9 },
  citacaoMinha: { borderLeftColor: cores.sobrePrimaria },
  citacaoAutor: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.primariaTexto },
  citacaoTexto: { fontFamily: fontes.texto, fontSize: 13, lineHeight: 18, color: cores.textoSuave },
  respondendo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingHorizontal: espaco.m, paddingTop: espaco.p, backgroundColor: cores.cartao, maxWidth: 720, width: '100%', alignSelf: 'center' },
  reacoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  silencio: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: espaco.m, paddingVertical: espaco.p, backgroundColor: cores.cartao },
  silencioTitulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  silencioOpcao: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: cores.campoBorda, backgroundColor: cores.fundo },
  silencioTexto: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.texto },
  reacao: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.campoBorda },
  reacaoMinha: { borderColor: cores.primaria, backgroundColor: cores.ambarClaro },
  reacaoGrande: { paddingHorizontal: 10, paddingVertical: 6, minWidth: 44, minHeight: 44, justifyContent: 'center' },
  reacaoTexto: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.texto },
  reacaoEmoji: { fontSize: 20 },
  confirmar: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center', marginTop: 4 },
  botaoEnquete: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: raio.pilula },
  escrever: { flexDirection: 'row', gap: espaco.p, alignItems: 'flex-end', padding: espaco.m, borderTopWidth: 1, borderTopColor: cores.campoBorda, backgroundColor: cores.cartao, maxWidth: 720, width: '100%', alignSelf: 'center' },
  campo: { flex: 1, minHeight: 44, maxHeight: 140, textAlignVertical: 'top' },
  erro: { paddingHorizontal: espaco.m, paddingBottom: espaco.p },
});
