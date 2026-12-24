import { tr } from '@/lib/idioma';
import { EMOJIS_REACAO, type EmojiReacao, type ListaRecados, quemReagiu, type Recado } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, type TextInputInstance, View } from 'react-native';
import { pressionado } from '@/lib/acessivel';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { paraIso } from '@/lib/datas';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { amanha, ministeriosDosRecados, quandoAgendado, quandoFoi, recadoParaGrupo } from '@/lib/recados';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

function Marcar({ rotulo, ligado, aoTrocar }: { rotulo: string; ligado: boolean; aoTrocar: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={ligado} onPress={aoTrocar} style={estilos.marcar}>
      <View style={[estilos.caixa, ligado && estilos.caixaLigada]}>{ligado && <Text style={estilos.visto}>✓</Text>}</View>
      <Text style={estilos.rotulo}>{rotulo}</Text>
    </Pressable>
  );
}

/** Para a liderança: quantos já leram, e ao tocar, quem leu e quem ainda não leu. */
function QuemLeu({ recado, token, igrejaId }: { recado: Recado; token: string; igrejaId: string }) {
  const [aberto, setAberto] = useState(false);
  const leituras = useQuery({
    queryKey: ['recado-leituras', recado.id], enabled: aberto,
    queryFn: () => api.leiturasDoRecado(token, igrejaId, recado.id),
  });
  const lembrar = useMutation({ mutationFn: () => api.lembrarRecado(token, igrejaId, recado.id) });
  if (!recado.leituras || recado.leituras.total === 0) return null;
  const { lidos, total } = recado.leituras;
  return (
    <View style={estilos.leituras}>
      <Pressable accessibilityRole="button" aria-expanded={aberto} onPress={() => setAberto(!aberto)}>
        <Text style={estilos.lidoPor}>{lidos === total ? tr('✓ Todos leram ({0})', total) : tr('👀 Lido por {0} de {1}', lidos, total)} · {aberto ? tr('esconder') : tr('ver quem')}</Text>
      </Pressable>
      {aberto && leituras.isError && <Texto>{leituras.error.message}</Texto>}
      {aberto && leituras.data && (
        <View style={estilos.listaLeitura}>
          {leituras.data.leram.length > 0 && <Text style={estilos.quando}>{tr('Leram: {0}', leituras.data.leram.map((p) => p.nome.split(' ')[0]).join(', '))}</Text>}
          {leituras.data.faltam.length > 0 && <Text style={estilos.quando}>{tr('Ainda não abriram: {0}', leituras.data.faltam.map((p) => p.nome.split(' ')[0]).join(', '))}</Text>}
          {leituras.data.faltam.length > 0 && (lembrar.isSuccess
            ? <Texto suave>{lembrar.data.avisados === 0 ? tr('Todo mundo já abriu.') : tr('Lembrete enviado para {0} {1} no celular.', lembrar.data.avisados, lembrar.data.avisados === 1 ? tr('pessoa') : tr('pessoas'))}</Texto>
            : <Botao secundario titulo={tr('Lembrar quem não abriu ({0})', leituras.data.faltam.length)} onPress={() => lembrar.mutate()} carregando={lembrar.isPending} />)}
          {lembrar.isError && <Texto>{lembrar.error.message}</Texto>}
        </View>
      )}
    </View>
  );
}

/** Mural da igreja: todo mundo lê; a liderança escreve, fixa e apaga. */
/** Os seis emojis embaixo do recado: tocar deixa ou tira a sua reação; o número aparece quando alguém reagiu. */
function ReacoesNoRecado({ recado, aoReagir }: { recado: Recado; aoReagir: (emoji: EmojiReacao) => void }) {
  return (
    <View style={estilos.reacoes} accessibilityLabel={tr('Reagir ao recado')}>
      {EMOJIS_REACAO.map((e) => {
        const r = recado.reacoes?.find((x) => x.emoji === e);
        return (
          <Pressable key={e} accessibilityRole="button" {...pressionado(!!r?.eu)}
            accessibilityLabel={r ? `${e} ${r.total}: ${quemReagiu(r)}` : tr('Reagir com {0}', e)} accessibilityHint={r?.eu ? tr('Toque para tirar a sua') : undefined}
            onPress={() => aoReagir(e)} style={[estilos.reacao, r?.eu && estilos.reacaoMinha, !r && estilos.reacaoVazia]}>
            <Text style={estilos.reacaoTexto}>{r ? `${e} ${r.total}` : e}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TelaRecados() {
  const params = useLocalSearchParams<{ igrejaId?: string; ministerioId?: string }>();
  const { token, igrejaId, igreja, lider } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const [procura, setProcura] = useState('');
  const [busca, setBusca] = useState('');
  useEffect(() => {
    const t = setTimeout(() => { setBusca(procura.trim().length >= 2 ? procura.trim() : ''); setAntigos([]); setFim(false); }, 350);
    return () => clearTimeout(t);
  }, [procura]);
  // Ver só os recados de um ministério (os ministérios vistos ficam nos chips mesmo depois de filtrar).
  const [verMinisterio, setVerMinisterio] = useState<string | null>(null);
  const [ministeriosVistos, setMinisteriosVistos] = useState<{ id: string; nome: string }[]>([]);
  const chave = ['recados', igrejaId, busca, verMinisterio];
  const lista = useQuery({ queryKey: chave, queryFn: () => api.recados(token!, igrejaId!, { busca: busca || undefined, ministerioId: verMinisterio ?? undefined }), enabled: !!token && !!igrejaId });
  useEffect(() => {
    if (lista.data) setMinisteriosVistos((ja) => { const n = ministeriosDosRecados(lista.data.itens, ja); return n.length === ja.length ? ja : n; });
  }, [lista.data]);
  const trocarVer = (id: string | null) => { setVerMinisterio(id); setAntigos([]); setFim(false); };
  const [antigos, setAntigos] = useState<Recado[]>([]);
  const [fim, setFim] = useState(false);
  const todos = [...(lista.data?.itens ?? []), ...antigos.filter((a) => !lista.data?.itens.some((x) => x.id === a.id))];
  const maisAntigos = useMutation({
    mutationFn: () => {
      const antes = todos.reduce((m, r) => (r.criadoEm < m ? r.criadoEm : m), todos[0]!.criadoEm);
      return api.recados(token!, igrejaId!, { busca: busca || undefined, antes, ministerioId: verMinisterio ?? undefined });
    },
    onSuccess: (r) => { setAntigos((a) => [...a, ...r.itens]); if (r.itens.length < 30) setFim(true); },
  });
  const [texto, setTexto] = useState('');
  const [fixar, setFixar] = useState(false);
  const [email, setEmail] = useState(false);
  const campoNovo = useRef<TextInputInstance>(null);
  /** "Usar de novo": copia o recado para a caixa de "Novo recado" (texto, fixado e para quem) e leva o foco até lá. */
  const usarDeNovo = (r: Recado) => {
    setTexto(r.texto); setFixar(r.fixado); setParaMinisterio(r.ministerio?.id ?? null); setDepois(false);
    setTimeout(() => campoNovo.current?.focus(), 50);
  };
  const [paraMinisterio, setParaMinisterio] = useState<string | null>(params.ministerioId ?? null);
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId && lider });
  const [apagando, setApagando] = useState<string | null>(null);
  const recarregar = () => { setAntigos([]); setFim(false); return cliente.invalidateQueries({ queryKey: ['recados', igrejaId] }); };
  const reagir = useMutation({
    mutationFn: (v: { id: string; emoji: EmojiReacao }) => api.reagirRecado(token!, igrejaId!, v.id, v.emoji),
    onSuccess: (r) => {
      cliente.setQueryData<ListaRecados>(chave, (d) => d && { itens: d.itens.map((x) => (x.id === r.recadoId ? { ...x, reacoes: r.reacoes } : x)) });
      setAntigos((a) => a.map((x) => (x.id === r.recadoId ? { ...x, reacoes: r.reacoes } : x)));
    },
  });
  const [depois, setDepois] = useState(false);
  const [dia, setDia] = useState(amanha());
  const [hora, setHora] = useState('08:00');
  const quando = depois ? paraIso(dia, hora) : null;
  const criar = useMutation({
    mutationFn: () => api.criarRecado(token!, igrejaId!, texto.trim(), fixar, email, quando ?? undefined, paraMinisterio ?? undefined),
    onSuccess: () => { setTexto(''); setFixar(false); setEmail(false); setDepois(false); setParaMinisterio(null); void recarregar(); },
  });
  const fixarRecado = useMutation({
    mutationFn: (r: Recado) => api.fixarRecado(token!, igrejaId!, r.id, !r.fixado),
    onSuccess: () => void recarregar(),
  });
  const [corrigindo, setCorrigindo] = useState<{ id: string; texto: string } | null>(null);
  const alterar = useMutation({
    mutationFn: (v: { id: string; texto?: string; publicarEm?: null }) => api.alterarRecado(token!, igrejaId!, v.id, { texto: v.texto, publicarEm: v.publicarEm }),
    onSuccess: () => { setCorrigindo(null); void recarregar(); },
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarRecado(token!, igrejaId!, id),
    onSuccess: () => { setApagando(null); void recarregar(); },
  });
  const agora = new Date();
  // Abrir o mural conta como ler os recados que ainda não estavam marcados.
  const marcados = useRef(new Set<string>());
  useEffect(() => {
    const novos = (lista.data?.itens ?? []).filter((r) => r.lido === false && !marcados.current.has(r.id)).map((r) => r.id);
    if (!token || !igrejaId || novos.length === 0) return;
    novos.forEach((id) => marcados.current.add(id));
    void api.marcarRecadosLidos(token, igrejaId, novos.slice(0, 50))
      .then(() => cliente.setQueryData<ListaRecados>(chave, (d) => d && { itens: d.itens.map((r) => (novos.includes(r.id) ? { ...r, lido: true } : r)) }))
      .catch(() => novos.forEach((id) => marcados.current.delete(id)));
  }, [lista.data, token, igrejaId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Mural de recados'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {lider && (
        <Cartao titulo={tr('Novo recado')}>
          <Campo ref={campoNovo} value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel={tr('Recado')}
            placeholder={tr('Ensaio geral sábado às 15h. Tragam as cifras impressas.')} style={estilos.campo} />
          {(ministerios.data?.itens.length ?? 0) > 1 && (
            <View style={estilos.para} accessibilityRole="radiogroup" accessibilityLabel={tr('Para quem é o recado')}>
              <Text style={estilos.quando}>{tr('Para:')}</Text>
              {[{ id: null, nome: tr('A igreja toda') }, ...ministerios.data!.itens.map((m) => ({ id: m.id as string | null, nome: m.nome }))].map((m) => (
                <Pressable key={m.id ?? 'todos'} accessibilityRole="radio" aria-checked={paraMinisterio === m.id} onPress={() => setParaMinisterio(m.id)}
                  style={[estilos.chip, paraMinisterio === m.id && estilos.chipLigado]}>
                  <Text style={[estilos.chipTexto, paraMinisterio === m.id && estilos.chipTextoLigado]}>{m.nome}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {paraMinisterio && <Texto suave>{tr('Só quem é desse ministério (e a liderança) vê o recado e recebe o aviso.')}</Texto>}
          <Marcar rotulo={tr('Fixar no topo do mural')} ligado={fixar} aoTrocar={() => setFixar(!fixar)} />
          <Marcar rotulo={paraMinisterio ? tr('Mandar também por e-mail para o ministério') : tr('Mandar também por e-mail para a igreja')} ligado={email} aoTrocar={() => setEmail(!email)} />
          <Marcar rotulo={tr('Publicar mais tarde')} ligado={depois} aoTrocar={() => setDepois(!depois)} />
          {depois && (
            <View style={estilos.acoes}>
              <Campo value={dia} onChangeText={setDia} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Dia da publicação')} style={estilos.data} />
              <Campo value={hora} onChangeText={setHora} placeholder="08:00" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Hora da publicação')} style={estilos.hora} />
            </View>
          )}
          {depois && !quando && <Texto>{tr('Confira o dia e a hora.')}</Texto>}
          {depois && !!quando && <Texto>{tr('A igreja vê o recado, e recebe o aviso, nessa hora. Até lá, só a liderança vê.')}</Texto>}
          {criar.isError && <Texto>{criar.error.message}</Texto>}
          <Botao titulo={depois ? tr('Agendar recado') : tr('Publicar recado')} onPress={() => criar.mutate()} carregando={criar.isPending} desabilitado={texto.trim().length < 2 || (depois && !quando)} />
        </Cartao>
      )}
      {lista.isError && <Texto>{lista.error.message}</Texto>}
      {(busca || (lista.data?.itens.length ?? 0) >= 5) && (
        <Campo value={procura} onChangeText={setProcura} placeholder={tr('Procurar no mural')} accessibilityLabel={tr('Procurar no mural')} autoCorrect={false} />
      )}
      {ministeriosVistos.length > 0 && (
        <View style={estilos.chips} accessibilityRole="radiogroup" accessibilityLabel={tr('Ver recados de')}>
          {[{ id: null as string | null, nome: tr('Tudo') }, ...ministeriosVistos].map((m) => (
            <Pressable key={m.id ?? 'tudo'} accessibilityRole="radio" aria-checked={verMinisterio === m.id} onPress={() => trocarVer(m.id)}
              style={[estilos.chip, verMinisterio === m.id && estilos.chipLigado]}>
              <Text style={[estilos.chipTexto, verMinisterio === m.id && estilos.chipTextoLigado]}>{m.id ? tr('Só {0}', m.nome) : m.nome}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {lista.isSuccess && lista.data.itens.length === 0 && busca !== '' && <Texto suave>{tr('Nenhum recado com "{0}".', busca)}</Texto>}
      {lista.isSuccess && lista.data.itens.length === 0 && busca === '' && (
        <TicoDiz>{lider ? tr('Mural vazio. Um recado aqui evita trinta mensagens repetidas no grupo.') : tr('Nenhum recado da liderança{0} por enquanto.', igreja ? tr(' da {0}', igreja.nome) : '')}</TicoDiz>
      )}
      {todos.map((r) => (
        <Cartao key={r.id} acao={r.agendadoPara ? <Etiqueta tom="ambar">{`⏰ ${quandoAgendado(r.agendadoPara)}`}</Etiqueta> : r.fixado ? <Etiqueta tom="marca">{tr('📌 fixado')}</Etiqueta> : undefined}>
          <View style={estilos.autor}>
            <Avatar nome={r.autor?.nome ?? '?'} pixel={r.autor?.avatar ?? null} tamanho={32} />
            <Text style={estilos.nome}>{r.autor?.nome ?? tr('Liderança')}</Text>
            {r.ministerio && <Etiqueta tom="marca">{tr('só {0}', r.ministerio.nome)}</Etiqueta>}
            {!r.agendadoPara && <Text style={estilos.quando}>{quandoFoi(r.criadoEm, agora)}</Text>}
          </View>
          {corrigindo?.id === r.id ? (
            <View style={{ gap: espaco.p }}>
              <Campo value={corrigindo.texto} onChangeText={(t) => setCorrigindo({ id: r.id, texto: t })} multiline maxLength={1000} accessibilityLabel={tr('Corrigir o recado')} style={estilos.campo} />
              <View style={estilos.acoes}>
                <Botao titulo={tr('Salvar')} onPress={() => alterar.mutate({ id: r.id, texto: corrigindo.texto.trim() })} carregando={alterar.isPending} desabilitado={corrigindo.texto.trim().length < 2} />
                <Botao secundario titulo={tr('Cancelar')} onPress={() => setCorrigindo(null)} />
              </View>
              <Texto suave>{tr('Corrigir não avisa ninguém de novo.')}</Texto>
            </View>
          ) : <Text style={estilos.texto}>{r.texto}</Text>}
          {alterar.isError && alterar.variables?.id === r.id && <Texto>{alterar.error.message}</Texto>}
          <ReacoesNoRecado recado={r} aoReagir={(emoji) => reagir.mutate({ id: r.id, emoji })} />
          {lider && !r.agendadoPara && <QuemLeu recado={r} token={token!} igrejaId={igrejaId!} />}
          {lider && (apagando === r.id ? (
            <View style={estilos.acoes}>
              <Texto>{tr('Apagar este recado?')}</Texto>
              <Botao variante="ambar" titulo={tr('Sim, apagar')} onPress={() => apagar.mutate(r.id)} carregando={apagar.isPending} />
              <Botao secundario titulo={tr('Não')} onPress={() => setApagando(null)} />
            </View>
          ) : (
            <View style={estilos.acoes}>
              {r.agendadoPara && <Botao titulo={tr('Publicar agora')} onPress={() => alterar.mutate({ id: r.id, publicarEm: null })} carregando={alterar.isPending && alterar.variables?.publicarEm === null} />}
              <Botao secundario titulo={r.fixado ? tr('Soltar do topo') : tr('Fixar no topo')} onPress={() => fixarRecado.mutate(r)} />
              {corrigindo?.id !== r.id && <Botao secundario titulo={tr('Corrigir')} onPress={() => setCorrigindo({ id: r.id, texto: r.texto })} />}
              <Botao secundario titulo={tr('Usar de novo')} onPress={() => usarDeNovo(r)} />
              {!r.agendadoPara && <Botao secundario titulo={tr('Mandar no WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(recadoParaGrupo(r, igreja?.nome)))} />}
              <Botao secundario titulo={tr('Apagar')} onPress={() => setApagando(r.id)} />
            </View>
          ))}
        </Cartao>
      ))}
      {lista.isSuccess && (lista.data.itens.length >= 30 || antigos.length > 0) && !fim && (
        <Botao secundario titulo={tr('Ver recados mais antigos')} onPress={() => maisAntigos.mutate()} carregando={maisAntigos.isPending} />
      )}
      {maisAntigos.isError && <Texto>{maisAntigos.error.message}</Texto>}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  para: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: raio.pilula, borderWidth: 1, borderColor: cores.campoBorda },
  chipLigado: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  chipTexto: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.texto },
  chipTextoLigado: { color: cores.sobrePrimaria },
  data: { minWidth: 140, flex: 1 },
  hora: { width: 100 },
  reacoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  reacao: { minHeight: 36, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, backgroundColor: cores.fundo, borderWidth: 1, borderColor: cores.campoBorda },
  reacaoVazia: { opacity: 0.7 },
  reacaoMinha: { borderColor: cores.primaria, backgroundColor: cores.ambarClaro },
  reacaoTexto: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  campo: { minHeight: 96, textAlignVertical: 'top' },
  marcar: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  caixa: { width: 24, height: 24, borderRadius: raio.campo / 3, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao },
  caixaLigada: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  visto: { color: cores.sobrePrimaria, fontFamily: fontes.textoForte, fontSize: 14 },
  rotulo: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto, flex: 1 },
  autor: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, flex: 1 },
  quando: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  texto: { fontFamily: fontes.texto, fontSize: 16, lineHeight: 23, color: cores.texto },
  leituras: { gap: 4 },
  lidoPor: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave, paddingVertical: 4 },
  listaLeitura: { gap: 2 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center' },
});
