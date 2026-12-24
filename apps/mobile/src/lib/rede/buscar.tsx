import { tr } from '@/lib/idioma';
import { type BuscarMusicos, type Cidade, lerReais, type MusicoPerto, nomeDaCidade, type PerfilRede, type Posicao } from '@mgb/contratos';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { nomeDoEvento } from '../evento';
import { FUNCAO_DO_INSTRUMENTO } from '../ministerio/cores';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { Declaracao } from '../musicas/comunidade';
import { Pilulas } from '../pilulas';
import { cores, espaco } from '../tema';
import { TicoDiz } from '../tico';
import { LerAvaliacoes } from './avaliacao';
import { EscolherCidade } from './cidade';
import { Convidar, type EncontroDaRede } from './convidar';
import { comoToca, fraseDaReputacao, recursos } from './dados';
import { MapaDaRede } from './mapa';
import { OPCOES_INSTRUMENTO, OPCOES_RAIO } from './perfil';
import { BloquearOuDenunciar } from './seguranca';

type Instrumento = MusicoPerto['instrumentos'][number];

export function BuscarNaRede({ token, perfil, encontro, instrumentoPedido }: {
  token: string; perfil: PerfilRede | null; encontro: EncontroDaRede | null; instrumentoPedido: Instrumento | null;
}) {
  const router = useRouter();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token) });
  const lidera = !!eu.data?.igrejas.some((i) => i.papel === 'lider' || i.papel === 'admin');
  const [cidade, setCidade] = useState<Cidade | null>(perfil?.cidade ?? null);
  const [posicao, setPosicao] = useState<Posicao | null>(null);
  const [raio, setRaio] = useState('25');
  const [instrumento, setInstrumento] = useState<Instrumento | 'todos'>(instrumentoPedido ?? 'todos');
  const [aceita, setAceita] = useState<'todos' | 'voluntario' | 'cache'>('todos');
  const [maisFiltros, setMaisFiltros] = useState(false);
  const [ate, setAte] = useState('');
  const [veiculo, setVeiculo] = useState(false);
  const [proprio, setProprio] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [convidando, setConvidando] = useState<string | null>(null);
  const maximo = aceita === 'voluntario' ? null : lerReais(ate);
  const filtros: BuscarMusicos | null = cidade && {
    onde: posicao ? { posicao } : { cidadeId: cidade.id }, raioKm: Number(raio),
    ...(instrumento !== 'todos' ? { instrumento } : {}), ...(aceita !== 'todos' ? { aceita } : {}),
    ...(maximo && maximo >= 100 ? { cacheMaximoCentavos: maximo } : {}), ...(veiculo ? { veiculo } : {}), ...(proprio ? { instrumentoProprio: proprio } : {}),
    ...(encontro ? { quando: encontro.culto.data } : {}),
  };
  const q = useInfiniteQuery({
    queryKey: ['rede', 'busca', token, filtros],
    queryFn: ({ pageParam }) => api.buscarNaRede(token, { ...filtros!, pular: pageParam }),
    initialPageParam: 0, enabled: !!filtros,
    getNextPageParam: (ultima, paginas) => (ultima.temMais ? paginas.reduce((n, p) => n + p.itens.length, 0) : undefined),
  });
  const itens = q.data?.pages.flatMap((p) => p.itens) ?? [];
  // Quem foi tocado no mapa vai para o começo da lista.
  const lista = [...itens].sort((a, b) => Number(b.usuarioId === escolhido) - Number(a.usuarioId === escolhido));

  return (
    <>
      <Cartao titulo={tr('Quem você procura?')}>
        {encontro && <Texto suave>{tr('{0} · {1}. Quem aceitar entra direto na escala.', nomeDoEvento(encontro.culto), dataBonita(encontro.culto.data))}</Texto>}
        <Pilulas opcoes={[{ valor: 'todos' as const, rotulo: tr('Todos') }, ...OPCOES_INSTRUMENTO]} valor={instrumento} aoEscolher={setInstrumento} />
        <Rotulo>{tr('Perto de onde?')}</Rotulo>
        <EscolherCidade token={token} cidade={cidade} detalhe={posicao ? tr('onde você está') : undefined} aoEscolher={(c, p) => { setCidade(c); setPosicao(p); }} />
        <Rotulo>{tr('Distância')}</Rotulo>
        <Pilulas opcoes={OPCOES_RAIO} valor={raio} aoEscolher={setRaio} />
        <Rotulo>{tr('Cachê')}</Rotulo>
        <Pilulas opcoes={[{ valor: 'todos' as const, rotulo: tr('Tanto faz') }, { valor: 'voluntario' as const, rotulo: tr('Voluntário') }, { valor: 'cache' as const, rotulo: tr('Com cachê') }]}
          valor={aceita} aoEscolher={setAceita} />
        {!maisFiltros && <Fila><Acao titulo={tr('Mais filtros')} aoTocar={() => setMaisFiltros(true)} /></Fila>}
        {maisFiltros && (
          <>
            {aceita !== 'voluntario' && (
              <>
                <Rotulo>{tr('Cachê até (em reais)')}</Rotulo>
                <Campo value={ate} onChangeText={setAte} keyboardType="numbers-and-punctuation" placeholder="200" accessibilityLabel={tr('Cachê até, em reais')} maxLength={10} />
              </>
            )}
            <Declaracao valor={veiculo} aoMudar={setVeiculo}>{tr('Tem carro ou moto')}</Declaracao>
            <Declaracao valor={proprio} aoMudar={setProprio}>{tr('Leva o instrumento')}</Declaracao>
          </>
        )}
      </Cartao>
      {!cidade && <TicoDiz>{tr('Me diz a cidade que eu mostro quem toca por perto.')}</TicoDiz>}
      {q.isLoading && <ActivityIndicator color={cores.primaria} />}
      {q.isError && <Aviso>{q.error.message}</Aviso>}
      {q.isSuccess && itens.length === 0 && (
        <TicoDiz>{tr('Ninguém por aqui com esses filtros ainda. Aumenta a distância ou abre uma vaga, na aba Vagas, para quem chegar.')}</TicoDiz>
      )}
      {itens.length > 0 && (
        <Cartao titulo={tr('{0}{1} {2} por perto', itens.length, q.hasNextPage ? tr(' ou mais') : '', itens.length === 1 ? tr('músico') : tr('músicos'))}>
          <MapaDaRede itens={itens} raioKm={Number(raio)} escolhido={escolhido} aoEscolher={setEscolhido} />
        </Cartao>
      )}
      {lista.map((m) => (
        <Cartao key={m.usuarioId}>
          <View style={estilos.topo}>
            <Avatar nome={m.nome} pixel={m.avatar} tamanho={52} />
            <View style={{ flex: 1 }}>
              <Texto forte>{m.nome}</Texto>
              <Texto>{m.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i]).join(', ')}</Texto>
              <Texto suave>{tr('{0} · até {1} km', nomeDaCidade(m.cidade), m.ateKm)}</Texto>
              {m.reputacao && <Texto forte>{fraseDaReputacao(m.reputacao)}</Texto>}
            </View>
          </View>
          <Texto>{comoToca(m)}</Texto>
          {recursos(m) && <Texto suave>{recursos(m)!}</Texto>}
          {!!m.sobre && <Texto>{m.sobre}</Texto>}
          {m.reputacao && lidera && <LerAvaliacoes token={token} usuarioId={m.usuarioId} nome={m.nome} />}
          {convidando === m.usuarioId ? (
            <Convidar musico={m} encontro={encontro} instrumento={instrumento === 'todos' ? null : instrumento} token={token}
              aoMandar={(c) => router.push(`/rede/convite/${c.id}`)} aoDesistir={() => setConvidando(null)} />
          ) : (
            <>
              <Botao titulo={tr('Convidar para tocar')} onPress={() => setConvidando(m.usuarioId)} />
              {(m.conviteId || m.video) && <Fila>
                {m.conviteId && <Acao titulo={tr('Ver o convite')} aoTocar={() => router.push(`/rede/convite/${m.conviteId!}`)} />}
                {m.video && <Acao titulo={tr('▶ Ver tocando')} rotulo={tr('Ver {0} tocando', m.nome)} aoTocar={() => void Linking.openURL(m.video!)} />}
              </Fila>}
              <BloquearOuDenunciar token={token} usuarioId={m.usuarioId} nome={m.nome} />
            </>
          )}
        </Cartao>
      ))}
      {q.hasNextPage && <Botao secundario titulo={tr('Ver mais')} onPress={() => void q.fetchNextPage()} carregando={q.isFetchingNextPage} />}
    </>
  );
}

const estilos = StyleSheet.create({ topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m } });
