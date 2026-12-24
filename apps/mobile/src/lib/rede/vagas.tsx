import { tr } from '@/lib/idioma';
import { type AbrirVaga, type Cidade, fraseDoValor, lerReais, MAX_CACHE_CENTAVOS, type MusicoPerto, nomeDaCidade, type PerfilRede, type Posicao, type VagaRede } from '@mgb/contratos';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita, paraIso, proximoDomingo } from '../datas';
import { nomeDoEvento } from '../evento';
import { FUNCAO_DO_INSTRUMENTO } from '../ministerio/cores';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { Declaracao } from '../musicas/comunidade';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { EscolherCidade } from './cidade';
import type { EncontroDaRede } from './convidar';
import { fraseDaReputacao, situacaoDaVaga } from './dados';
import { OPCOES_INSTRUMENTO, OPCOES_RAIO } from './perfil';

type Instrumento = MusicoPerto['instrumentos'][number];

/** Vagas abertas por perto, as minhas e o botão de abrir. */
export function VagasDaRede({ token, perfil, encontro, instrumentoPedido }: {
  token: string; perfil: PerfilRede | null; encontro: EncontroDaRede | null; instrumentoPedido: Instrumento | null;
}) {
  const [abrindo, setAbrindo] = useState(!!encontro);
  const minhas = useQuery({ queryKey: ['rede', 'vagas', 'minhas', token], queryFn: () => api.minhasVagas(token) });
  return (
    <>
      {abrindo ? <FormularioVaga token={token} cidadeInicial={perfil?.cidade ?? null} encontro={encontro} instrumentoInicial={instrumentoPedido} aoDesistir={() => setAbrindo(false)} /> : (
        <Cartao titulo={tr('Precisa de um músico?')}>
          <Texto>{tr('Abra uma vaga. O app avisa quem toca por perto, e quem puder se oferece.')}</Texto>
          <Botao titulo={tr('Abrir uma vaga')} onPress={() => setAbrindo(true)} />
        </Cartao>
      )}
      {!!minhas.data?.itens.length && <Cartao titulo={tr('Vagas que você abriu')}>{minhas.data.itens.map((v) => <LinhaVaga key={v.id} v={v} />)}</Cartao>}
      {!abrindo && <VagasPorPerto token={token} cidadeInicial={perfil?.cidade ?? null} />}
    </>
  );
}

function LinhaVaga({ v }: { v: VagaRede }) {
  const router = useRouter();
  const s = situacaoDaVaga(v);
  return (
    <Pressable accessibilityRole="link" style={estilos.linha} onPress={() => router.push(`/rede/vaga/${v.id}`)}>
      {!v.minha && <Avatar nome={v.igreja ?? v.autor.nome} pixel={v.igreja ? null : v.autor.avatar} tamanho={40} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Texto forte>{`${tr(FUNCAO_DO_INSTRUMENTO[v.instrumento])} · ${dataBonita(v.quando)}`}</Texto>
        <Texto suave>{[v.igreja ?? (v.minha ? null : v.autor.nome), nomeDaCidade(v.cidade), v.ateKm && tr('até {0} km', v.ateKm)].filter(Boolean).join(' · ')}</Texto>
        <Texto suave>{fraseDoValor(v.valorCentavos)}</Texto>
        {!v.minha && v.autor.reputacao && <Texto suave>{fraseDaReputacao(v.autor.reputacao)}</Texto>}
        {s && <Etiqueta tom={s.tom}>{s.rotulo}</Etiqueta>}
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

function VagasPorPerto({ token, cidadeInicial }: { token: string; cidadeInicial: Cidade | null }) {
  const [cidade, setCidade] = useState<Cidade | null>(cidadeInicial);
  const [posicao, setPosicao] = useState<Posicao | null>(null);
  const [raio, setRaio] = useState('50');
  const [instrumento, setInstrumento] = useState<Instrumento | 'todos'>('todos');
  const filtros = cidade && { onde: posicao ? { posicao } : { cidadeId: cidade.id }, raioKm: Number(raio), ...(instrumento !== 'todos' ? { instrumento } : {}) };
  const q = useInfiniteQuery({
    queryKey: ['rede', 'vagas', 'perto', token, filtros], queryFn: ({ pageParam }) => api.buscarVagas(token, { ...filtros!, pular: pageParam }),
    initialPageParam: 0, enabled: !!filtros,
    getNextPageParam: (ultima, paginas) => (ultima.temMais ? paginas.reduce((n, p) => n + p.itens.length, 0) : undefined),
  });
  const itens = q.data?.pages.flatMap((p) => p.itens) ?? [];
  return (
    <Cartao titulo={tr('Vagas por perto')}>
      <EscolherCidade token={token} cidade={cidade} detalhe={posicao ? tr('onde você está') : undefined} aoEscolher={(c, p) => { setCidade(c); setPosicao(p); }} />
      <Rotulo>{tr('Distância')}</Rotulo>
      <Pilulas opcoes={OPCOES_RAIO} valor={raio} aoEscolher={setRaio} />
      <Rotulo>{tr('Instrumento')}</Rotulo>
      <Pilulas opcoes={[{ valor: 'todos' as const, rotulo: tr('Todos') }, ...OPCOES_INSTRUMENTO]} valor={instrumento} aoEscolher={setInstrumento} />
      {q.isLoading && <ActivityIndicator color={cores.primaria} />}
      {q.isError && <Aviso>{q.error.message}</Aviso>}
      {q.isSuccess && itens.length === 0 && <TicoDiz>{tr('Nenhuma vaga por aqui agora. Com o perfil na busca, eu aviso quando abrir uma para você.')}</TicoDiz>}
      {itens.map((v) => <LinhaVaga key={v.id} v={v} />)}
      {q.hasNextPage && <Botao secundario titulo={tr('Ver mais')} onPress={() => void q.fetchNextPage()} carregando={q.isFetchingNextPage} />}
    </Cartao>
  );
}

function FormularioVaga({ token, cidadeInicial, encontro, instrumentoInicial, aoDesistir }: {
  token: string; cidadeInicial: Cidade | null; encontro: EncontroDaRede | null; instrumentoInicial: Instrumento | null; aoDesistir: () => void;
}) {
  const cliente = useQueryClient();
  const router = useRouter();
  const [instrumento, setInstrumento] = useState<Instrumento | null>(instrumentoInicial);
  const [cidade, setCidade] = useState<Cidade | null>(cidadeInicial);
  const [data, setData] = useState(proximoDomingo());
  const [hora, setHora] = useState('19:00');
  const [local, setLocal] = useState(encontro?.culto.local ?? '');
  const [detalhes, setDetalhes] = useState('');
  const [comCache, setComCache] = useState(false);
  const [valor, setValor] = useState('');
  const [veiculo, setVeiculo] = useState(false);
  const [proprio, setProprio] = useState(false);
  const quando = encontro ? encontro.culto.data : paraIso(data, hora);
  const centavos = comCache ? lerReais(valor) : null;
  const valorRuim = comCache && (centavos === null || centavos < 100 || centavos > MAX_CACHE_CENTAVOS);
  const abrir = useMutation({
    mutationFn: (corpo: AbrirVaga) => api.abrirVaga(token, corpo),
    onSuccess: (r) => { void cliente.invalidateQueries({ queryKey: ['rede'] }); router.push({ pathname: '/rede/vaga/[id]', params: { id: r.vaga.id, avisados: String(r.avisados) } }); },
  });
  const mandar = () => abrir.mutate({
    instrumento: instrumento!, cidadeId: cidade!.id, local: local.trim(), detalhes: detalhes.trim(), valorCentavos: centavos, pedeVeiculo: veiculo, pedeInstrumento: proprio,
    ...(encontro ? { culto: { igrejaId: encontro.igrejaId, cultoId: encontro.culto.id } } : { quando: quando! }),
  });
  return (
    <Cartao titulo={tr('Abrir uma vaga')}>
      {encontro && <Texto forte>{`${nomeDoEvento(encontro.culto)} · ${dataBonita(encontro.culto.data)}`}</Texto>}
      <Rotulo>{tr('Precisa de quem?')}</Rotulo>
      <Pilulas opcoes={OPCOES_INSTRUMENTO} valor={instrumento} aoEscolher={setInstrumento} />
      {!encontro && (
        <>
          <Rotulo>{tr('Data (dia/mês/ano)')}</Rotulo>
          <Campo value={data} onChangeText={setData} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Data')} />
          <Rotulo>{tr('Horário')}</Rotulo>
          <Campo value={hora} onChangeText={setHora} placeholder="19:00" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Horário')} />
        </>
      )}
      <Rotulo>{tr('Cidade')}</Rotulo>
      <EscolherCidade token={token} cidade={cidade} aoEscolher={(c) => setCidade(c)} />
      <Rotulo>{encontro ? tr('Local (vazio usa o do encontro)') : tr('Local')}</Rotulo>
      <Campo value={local} onChangeText={setLocal} maxLength={160} placeholder={tr('Igreja, rua e bairro')} accessibilityLabel={tr('Local')} />
      <Texto suave>{tr('Todos veem a cidade. O local só aparece para quem se oferecer.')}</Texto>
      <Rotulo>{tr('Valor')}</Rotulo>
      <Pilulas opcoes={[{ valor: 'nao', rotulo: tr('Voluntário') }, { valor: 'sim', rotulo: tr('Com cachê') }]} valor={comCache ? 'sim' : 'nao'} aoEscolher={(v) => setComCache(v === 'sim')} />
      {comCache && (
        <>
          <Campo value={valor} onChangeText={setValor} keyboardType="numbers-and-punctuation" placeholder="150" accessibilityLabel={tr('Cachê em reais')} maxLength={10} />
          <Texto suave>{tr('Cachê em reais, pago direto de você para a pessoa. Quem se oferecer pode pedir outro valor.')}</Texto>
          {valorRuim && !!valor.trim() && <Aviso>{tr('Escreva só o valor, como 150 ou 150,50.')}</Aviso>}
        </>
      )}
      <Declaracao valor={veiculo} aoMudar={setVeiculo}>{tr('Precisa ir de carro ou moto própria')}</Declaracao>
      <Declaracao valor={proprio} aoMudar={setProprio}>{tr('Precisa levar o instrumento')}</Declaracao>
      <Rotulo>{tr('Recado (opcional)')}</Rotulo>
      <Campo value={detalhes} onChangeText={setDetalhes} multiline maxLength={500} accessibilityLabel={tr('Recado')} placeholder={tr('Estilo, passagem de som, o que tem no palco…')} />
      {!quando && <Aviso>{tr('Confira a data e o horário.')}</Aviso>}
      {abrir.isError && <Aviso>{abrir.error.message}</Aviso>}
      <Botao titulo={tr('Abrir a vaga')} onPress={mandar} carregando={abrir.isPending} desabilitado={!instrumento || !cidade || !quando || valorRuim || (!encontro && local.trim().length < 3)} />
      <Fila><Acao titulo={tr('Desistir')} aoTocar={aoDesistir} /></Fila>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
