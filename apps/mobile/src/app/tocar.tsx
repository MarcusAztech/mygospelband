import { comArranjo, letraDoRepertorio, type ItemRepertorio, type Musica } from '@mgb/contratos';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { moverTom } from '@/lib/musicas/ajustar-lista';
import { LerAnotacao, MinhaAnotacao } from '@/lib/musicas/anotacao';
import { avisoDaOrdem } from '@/lib/musicas/arranjo';
import { buscarLetra } from '@/lib/musicas/buscar-letra';
import { Acao, Aviso, Links, Redondo } from '@/lib/musicas/campos-musica';
import { Capotraste } from '@/lib/musicas/capotraste';
import { filtrarMusicas, nossa, resumoVersao, versaoPrincipal } from '@/lib/musicas/dados';
import { FolhaLetra } from '@/lib/musicas/folha-letra';
import { Espontaneo } from '@/lib/musicas/espontaneo-tela';
import { BarraDoFundo, LigarFundo } from '@/lib/musicas/fundo-continuo';
import { textoDaEmenda } from '@/lib/musicas/combinados';
import { Imprimir } from '@/lib/musicas/imprimir';
import { MapaEmFila } from '@/lib/musicas/mapa-em-fila';
import { Metronomo } from '@/lib/musicas/metronomo';
import { AbrirPartituras } from '@/lib/musicas/partituras';
import { usePelaLetra } from '@/lib/musicas/pela-letra';
import { useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import { PorNaLista } from '@/lib/musicas/usar-em';
import { useCapo } from '@/lib/musicas/usar-capo';
import { useRolagem } from '@/lib/musicas/usar-rolagem';
import { useTamanho } from '@/lib/musicas/usar-tamanho';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { semitons, tomComCapo } from '@/lib/tom';
import { BotaoVoltar } from '@/lib/voltar';

const NENHUMA: Musica[] = [];
const mapaDaVersao = (musicas: Musica[], l: { musicaId: string; versaoId: string }) =>
  musicas.find((m) => m.id === l.musicaId)?.versoes.find((v) => v.id === l.versaoId)?.mapa ?? [];

/** Cifra em tela cheia de qualquer música da igreja: para quando pedem uma que não está na lista. */
export default function Tocar() {
  const params = useLocalSearchParams<{ igrejaId?: string; musica?: string; versao?: string; culto?: string; repertorio?: string; ordem?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const musica = musicas.data?.itens.find((m) => m.id === params.musica);

  const repertorios = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token!, igrejaId!), enabled: !!token && !!igrejaId && !!params.repertorio });
  const lista = repertorios.data?.itens.find((r) => r.id === params.repertorio);

  // Traz as cifras da lista toda ao abrir: a próxima entra na hora, mesmo se o sinal cair no meio.
  const cliente = useQueryClient();
  useEffect(() => {
    if (!lista || !token || !igrejaId) return;
    void (async () => {
      for (const { musicaId, versao } of lista.itens) {
        if (versao) await cliente.prefetchQuery({ queryKey: ['letra', igrejaId, versao.id], queryFn: () => buscarLetra(token, igrejaId, musicaId, versao.id), staleTime: 60_000 });
      }
    })();
  }, [lista, token, igrejaId, cliente]);

  if (params.repertorio) {
    const itens = lista?.itens ?? [];
    const n = Math.max(0, itens.findIndex((i) => String(i.ordem) === params.ordem));
    const item = itens[n];
    const proxima = itens[n + 1];
    if (lista && item && musicas.data && token && igrejaId) {
      return (
        <>
          <Cabecalho titulo={lista.nome} para="/repertorios" />
          {/* A música pode ter saído da lista da igreja: o nome e o lugar no repertório continuam. */}
          <Folha key={item.ordem} musica={musicas.data.itens.find((m) => m.id === item.musicaId) ?? { id: item.musicaId, titulo: item.titulo, versoes: [] }}
            versaoPedida={item.versao?.id} tomPedido={item.tom} arranjo={item.arranjo} token={token} igrejaId={igrejaId}
            rodape={() => (
              <Imprimir titulo="Imprimir o repertório" lista={{ nome: lista.nome, detalhe: '', arquivo: `Repertório - ${lista.nome}`, itens }}
                letras={async () => {
                  const guardadas = (await Promise.all(itens.map((i) => (i.versao ? buscarLetra(token, igrejaId, i.musicaId, i.versao.id) : null)))).filter((l) => l !== null);
                  return guardadas.map((l) => letraDoRepertorio(l, mapaDaVersao(musicas.data.itens, l), itens.filter((i) => i.versao?.id === l.versaoId)));
                }} />
            )}
            aviso={[`${n + 1} de ${itens.length}`, item.canta && `${item.canta.nome.split(' ')[0]} canta`, item.recado].filter(Boolean).join(' · ')}
            andar={{
              n, itens: itens.map((i) => ({ ordem: i.ordem, nome: i.titulo, tom: i.tom })),
              irPara: (ordem) => router.setParams({ ordem: String(ordem) }),
              anterior: n > 0 ? () => router.setParams({ ordem: String(itens[n - 1]!.ordem) }) : undefined,
              proxima: proxima && (() => router.setParams({ ordem: String(proxima.ordem) })),
              emenda: textoDaEmenda(item, proxima),
              aSeguir: proxima ? `A seguir: ${proxima.titulo}${proxima.tom ? ` · ${proxima.tom}` : ''}` : 'Última música',
            }} />
        </>
      );
    }
    const erro = repertorios.isError || musicas.isError;
    return (
      <Tela>
        <Cabecalho titulo="Tocar o repertório" para="/repertorios" />
        {erro ? <Aviso>Não consegui carregar o repertório.</Aviso>
          : !carregando && !igrejaId ? <Cartao><Texto>Entre com a conta da sua igreja para abrir as cifras.</Texto></Cartao>
            : repertorios.data && musicas.data ? <Texto>{lista ? 'Este repertório ainda não tem músicas.' : 'Este repertório não existe mais.'}</Texto>
              : <ActivityIndicator color={cores.primaria} />}
      </Tela>
    );
  }

  if (musica && token && igrejaId) {
    return (
      <>
        <Cabecalho />
        <Folha key={musica.id} musica={musica} versaoPedida={params.versao} token={token} igrejaId={igrejaId} aoTrocar={() => router.setParams({ musica: '', versao: '' })}
          rodape={(versaoId, tom) => !!params.culto && lider && <PorNaLista musica={musica} versaoId={versaoId} tom={tom} cultoId={params.culto} igrejaId={igrejaId} token={token} />} />
      </>
    );
  }
  return (
    <Tela>
      <Cabecalho />
      {(carregando || (!!igrejaId && musicas.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre com a conta da sua igreja para abrir as cifras.</Texto></Cartao>}
      {musicas.isError && <Aviso>Não consegui carregar as músicas.</Aviso>}
      {musicas.data && token && igrejaId && (
        <Escolher musicas={musicas.data.itens} token={token} igrejaId={igrejaId} aoEscolher={(id) => router.setParams({ musica: id, versao: '' })} />
      )}
    </Tela>
  );
}

const Cabecalho = ({ titulo = 'Tocar uma música', para = '/musicas' }: { titulo?: string; para?: '/musicas' | '/repertorios' }) => (
  <Stack.Screen options={{ headerShown: true, title: titulo, headerLeft: () => <BotaoVoltar para={para} /> }} />
);

function Escolher({ musicas, token, igrejaId, aoEscolher }: { musicas: Musica[]; token: string; igrejaId: string; aoEscolher: (id: string) => void }) {
  const [busca, setBusca] = useState('');
  // A cifra fica na versão da igreja: sem ela não há o que abrir. As mais tocadas vêm primeiro.
  const daIgreja = useMemo(() => musicas.filter((m) => nossa(m) && m.versoes.some((v) => v.daIgreja))
    .sort((a, b) => (b.uso?.vezesRecentes ?? 0) - (a.uso?.vezesRecentes ?? 0) || a.titulo.localeCompare(b.titulo, 'pt-BR')), [musicas]);
  const achadas = filtrarMusicas(daIgreja, busca).slice(0, 20);
  const letra = usePelaLetra({ igrejaId, token, busca, musicas: daIgreja.length > 0 ? daIgreja : NENHUMA });
  const pelaLetra = letra.achadas.filter(({ musica }) => !achadas.includes(musica)).slice(0, 5);
  const linha = (m: Musica, texto: string | null) => (
    <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Abrir a cifra de ${m.titulo}`} onPress={() => aoEscolher(m.id)} style={estilos.resultado}>
      <Text style={estilos.textoResultado}>{m.titulo}</Text>
      {!!texto && <Texto suave>{texto}</Texto>}
    </Pressable>
  );
  return (
    <>
      <Campo value={busca} onChangeText={setBusca} placeholder="Nome, autor ou pedaço da letra…" accessibilityLabel="Procurar a música" autoCorrect={false} autoFocus />
      {achadas.map((m) => { const v = versaoPrincipal(m); return linha(m, v && [v.tom, resumoVersao(v)].filter(Boolean).join(' · ')); })}
      {pelaLetra.map(({ musica, trecho }) => linha(musica, `Na letra: “${trecho}”`))}
      {achadas.length + pelaLetra.length === 0 && <Texto suave>{letra.procurando ? 'Procurando nas letras…' : busca.trim() ? 'Nada com essa busca. Aqui só entram as músicas da igreja que já têm versão.' : 'A igreja ainda não tem músicas com versão.'}</Texto>}
    </>
  );
}

function Folha({ musica, versaoPedida, tomPedido, arranjo, token, igrejaId, aoTrocar, andar, aviso, rodape }: {
  musica: Pick<Musica, 'id' | 'titulo' | 'versoes'>; versaoPedida?: string;
  /** Tom combinado no repertório, para a versão pedida. */
  tomPedido?: string | null;
  /** A ordem das partes só deste repertório. */
  arranjo?: ItemRepertorio['arranjo'];
  token: string; igrejaId: string;
  /** Volta para a busca. */
  aoTrocar?: () => void;
  /** Tocando um repertório: vai de uma música para a outra. */
  andar?: { anterior?: () => void; proxima?: () => void; aSeguir: string; emenda: string | null; n: number; itens: { ordem: number; nome: string; tom: string | null }[]; irPara: (ordem: number) => void };
  aviso?: string;
  rodape?: (versaoId: string | null, tom: string | null) => ReactNode;
}) {
  const versoes = musica.versoes.filter((v) => v.daIgreja);
  const [versaoId, setVersaoId] = useState(() => (versoes.find((v) => v.id === versaoPedida) ?? versoes.find((v) => v.principal) ?? versoes[0])?.id ?? null);
  // Escolheu outra versão, ou a combinada foi apagada: a ordem combinada não serve.
  const combinado = versaoId === versaoPedida ? arranjo : undefined;
  const daIgreja = versoes.find((v) => v.id === versaoId);
  const versao = daIgreja && comArranjo(daIgreja, combinado);
  const letra = useQuery({ queryKey: ['letra', igrejaId, versaoId], queryFn: () => buscarLetra(token, igrejaId, musica.id, versaoId!), enabled: !!versaoId });
  // Mesma consulta da página da música: mudar lá aparece aqui.
  const partituras = useQuery({ queryKey: ['partituras', igrejaId, versaoId], queryFn: () => api.partituras(token, igrejaId, musica.id, versaoId!), enabled: !!versaoId });
  const cifra = useMemo(() => (letra.data?.conteudo && !letra.data.retirada ? letraDoRepertorio(letra.data, daIgreja?.mapa ?? [], [{ arranjo: combinado, tom: tomPedido ?? null }]) : null),
    [letra.data, daIgreja, combinado, tomPedido]);
  const [ajuste, setAjuste] = useState(0);
  const [verLista, setVerLista] = useState(false);
  const [pulsando, setPulsando] = useState(false);
  const [tamanho, mudarTamanho] = useTamanho();
  // Escolheu outra versão: vale o tom dela, e não o combinado.
  const [primeira] = useState(versaoId);
  const daLista = versaoId === primeira ? tomPedido : null;
  const deSempre = daLista ?? versao?.tom ?? cifra?.tom ?? null;
  const tom = deSempre && moverTom(deSempre, ajuste);
  // Sem saber o tom em que a cifra foi escrita, não dá para mudar os acordes com segurança.
  const muda = !!cifra && semitons(cifra.tom, tom) !== null;
  const [casa, setCasa] = useCapo(versao?.id, tom);
  const capo = muda ? casa : 0;
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const fimDaFolha = useRef(0);
  const rolar = useRolagem(rolagem, { duracaoSegundos: versao?.duracaoSegundos, musica: undefined, guiada: false });
  useTeclado((c) => { if ((c === 'proxima' || c === 'anterior') && !rolar.virar(c, fimDaFolha.current)) andar?.[c]?.(); }, { umaPorVez: true });
  useTelaAcesa();

  return (
    <View style={estilos.tela}>
      <View style={estilos.barra}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo} numberOfLines={1} accessibilityRole="header">{musica.titulo}</Text>
            {!!aviso && <Texto suave>{aviso}</Texto>}
            {andar && <Texto suave={!andar.emenda} forte={!!andar.emenda}>{andar.emenda ?? andar.aSeguir}</Texto>}
            {!!ajuste && <Texto suave>{`O tom ${daLista ? 'do repertório' : 'de sempre'} é ${deSempre}`}</Texto>}
          </View>
          {muda && <Redondo rotulo="Descer meio tom" texto="−" aoTocar={() => setAjuste((a) => (a - 1) % 12)} />}
          <View style={estilos.tom} accessibilityLabel={`Tom ${tom ?? 'não informado'}`}><Text style={estilos.textoTom}>{tom ?? '–'}</Text></View>
          {muda && <Redondo rotulo="Subir meio tom" texto="+" aoTocar={() => setAjuste((a) => (a + 1) % 12)} />}
        </View>
        <View style={estilos.linha}>
          <View style={{ flex: 1, flexDirection: 'row', gap: espaco.p }}>
            {aoTrocar && <Acao titulo="Outra música" aoTocar={aoTrocar} />}
            {andar?.anterior && <Acao titulo="Anterior" rotulo="Música anterior" aoTocar={andar.anterior} />}
            {andar?.proxima && <Acao titulo="Próxima" rotulo="Próxima música" aoTocar={andar.proxima} />}
            {andar && andar.itens.length > 2 && <Acao titulo={verLista ? 'Fechar' : 'Lista'} rotulo={verLista ? 'Fechar a lista de músicas' : 'Ver a lista de músicas'} aoTocar={() => setVerLista((a) => !a)} />}
          </View>
          <Redondo rotulo="Diminuir a letra" texto="A−" aoTocar={() => mudarTamanho(-1)} />
          <Redondo rotulo="Aumentar a letra" texto="A+" aoTocar={() => mudarTamanho(1)} />
        </View>
        {cifra && rolar.podeRolar && (
          <View style={estilos.linha}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}><Acao titulo={rolar.rolando ? 'Parar de rolar' : 'Rolar sozinha'} aoTocar={rolar.alternar} /></View>
            <Texto suave>{`${String(rolar.ritmo).replace('.', ',')}×`}</Texto>
            <Redondo rotulo="Rolar mais devagar" texto="−" aoTocar={() => rolar.mudarRitmo(-1)} />
            <Redondo rotulo="Rolar mais rápido" texto="+" aoTocar={() => rolar.mudarRitmo(1)} />
          </View>
        )}
        <BarraDoFundo tom={tom} />
      </View>
      {andar && verLista && (
        <ScrollView style={estilos.lista} contentContainerStyle={{ padding: espaco.m, gap: espaco.p }}>
          {andar.itens.map((i, k) => (
            <Pressable key={i.ordem} accessibilityRole="button" aria-current={k === andar.n ? 'true' : undefined} style={[estilos.resultado, k === andar.n && estilos.aberta]}
              onPress={() => (k === andar.n ? setVerLista(false) : andar.irPara(i.ordem))}>
              <Text style={[estilos.textoResultado, k === andar.n && { color: cores.sobrePrimaria }]}>{`${k + 1}. ${i.nome}${i.tom ? ` · ${i.tom}` : ''}`}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <ScrollView key={versaoId} ref={rolagem} {...rolar.propsDaFolha} style={{ flex: 1 }} contentContainerStyle={estilos.conteudo}>
        {versoes.length > 1 && <Pilulas opcoes={versoes.map((v) => ({ valor: v.id, rotulo: v.nome }))} valor={versaoId} aoEscolher={(v) => { setVersaoId(v); setAjuste(0); setPulsando(false); }} />}
        <LerAnotacao musicaId={musica.id} igrejaId={igrejaId} token={token} />
        {!!combinado && <Texto forte>Arranjo só deste repertório:</Texto>}
        {versao && <MapaEmFila mapa={versao.mapa} meus={[]} />}
        {versao?.observacoes && <Texto>{versao.observacoes}</Texto>}
        {versao?.bpm && <Metronomo mudo bpm={versao.bpm} compasso={versao.compasso} tocando={pulsando} aoAlternar={() => setPulsando((p) => !p)} />}
        <LigarFundo tom={tom} />
        <AbrirPartituras partituras={partituras.data?.itens ?? []} igrejaId={igrejaId} token={token} />
        {!!versaoId && letra.isPending && <ActivityIndicator color={cores.primaria} />}
        {letra.isError && <Aviso>Não consegui carregar a cifra.</Aviso>}
        {(!versaoId || (letra.isSuccess && !cifra)) && <Texto>Esta música ainda não tem letra e cifra guardadas.</Texto>}
        <View style={estilos.folha} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; fimDaFolha.current = y + height; }}>
          {avisoDaOrdem(cifra?.foraDoArranjo) && <Aviso>{avisoDaOrdem(cifra?.foraDoArranjo)!}</Aviso>}
          {cifra && <FolhaLetra letra={cifra} tom={capo ? tomComCapo(tom, capo) : tom} escala={tamanho} mudo />}
        </View>
        <Espontaneo tom={tom} tomDaMao={capo ? tomComCapo(tom, capo) : tom} letra={cifra} />
        {cifra && versao && (
          <Imprimir titulo="Imprimir esta música" letras={[cifra]}
            lista={{ nome: null, detalhe: '', arquivo: musica.titulo, itens: [{ musicaId: musica.id, titulo: musica.titulo, tom, ordem: 1, versao }] }} />
        )}
        {rodape?.(versaoId, tom)}
        {!!versao?.links.length && <View style={{ gap: espaco.p }}><Texto suave>Ouvir esta versão</Texto><Links links={versao.links} /></View>}
        <MinhaAnotacao soMudar musicaId={musica.id} titulo={musica.titulo} igrejaId={igrejaId} token={token} />
        {cifra && <Capotraste letra={cifra} tom={tom} casa={capo} aoMudar={setCasa} />}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  barra: { paddingHorizontal: espaco.m, paddingVertical: espaco.p, gap: espaco.p, backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.linha },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  titulo: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto },
  tom: { minWidth: 48, height: 40, paddingHorizontal: espaco.p, borderRadius: 12, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.titulo, fontSize: 20, color: cores.sobrePrimaria },
  conteudo: { padding: espaco.m, gap: espaco.m, paddingBottom: 240, width: '100%', maxWidth: 900, alignSelf: 'center' },
  // Cobre só um pedaço: a cifra continua à vista embaixo.
  lista: { flexGrow: 0, maxHeight: '45%', backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.linha },
  aberta: { backgroundColor: cores.primaria },
  folha: { paddingLeft: 10 },
  resultado: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: cores.primariaFundo, gap: 2 },
  textoResultado: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
});
