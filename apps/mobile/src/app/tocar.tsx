import type { Musica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { moverTom } from '@/lib/musicas/ajustar-lista';
import { buscarLetra } from '@/lib/musicas/buscar-letra';
import { Acao, Aviso, Redondo } from '@/lib/musicas/campos-musica';
import { Capotraste } from '@/lib/musicas/capotraste';
import { filtrarMusicas, nossa, resumoVersao, versaoPrincipal } from '@/lib/musicas/dados';
import { FolhaLetra } from '@/lib/musicas/folha-letra';
import { MapaEmFila } from '@/lib/musicas/mapa-em-fila';
import { Metronomo } from '@/lib/musicas/metronomo';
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

/** Cifra em tela cheia de qualquer música da igreja: para quando pedem uma que não está na lista. */
export default function Tocar() {
  const params = useLocalSearchParams<{ igrejaId?: string; musica?: string; versao?: string; culto?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const musica = musicas.data?.itens.find((m) => m.id === params.musica);

  if (musica && token && igrejaId) {
    return (
      <>
        <Cabecalho />
        <Folha key={musica.id} musica={musica} versaoPedida={params.versao} cultoId={lider ? params.culto : undefined} token={token} igrejaId={igrejaId} aoTrocar={() => router.setParams({ musica: '', versao: '' })} />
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

const Cabecalho = () => <Stack.Screen options={{ headerShown: true, title: 'Tocar uma música', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />;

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

function Folha({ musica, versaoPedida, cultoId, token, igrejaId, aoTrocar }: { musica: Musica; versaoPedida?: string; /** Só para a liderança que veio de um encontro. */ cultoId?: string; token: string; igrejaId: string; aoTrocar: () => void }) {
  const versoes = musica.versoes.filter((v) => v.daIgreja);
  const [versaoId, setVersaoId] = useState(() => (versoes.find((v) => v.id === versaoPedida) ?? versoes.find((v) => v.principal) ?? versoes[0])?.id ?? null);
  const versao = versoes.find((v) => v.id === versaoId);
  const letra = useQuery({ queryKey: ['letra', igrejaId, versaoId], queryFn: () => buscarLetra(token, igrejaId, musica.id, versaoId!), enabled: !!versaoId });
  const cifra = letra.data?.conteudo && !letra.data.retirada ? letra.data : null;
  const [ajuste, setAjuste] = useState(0);
  const [pulsando, setPulsando] = useState(false);
  const [tamanho, mudarTamanho] = useTamanho();
  const deSempre = versao?.tom ?? cifra?.tom ?? null;
  const tom = deSempre && moverTom(deSempre, ajuste);
  // Sem saber o tom em que a cifra foi escrita, não dá para mudar os acordes com segurança.
  const muda = !!cifra && semitons(cifra.tom, tom) !== null;
  const [casa, setCasa] = useCapo(versao?.id, tom);
  const capo = muda ? casa : 0;
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const fimDaFolha = useRef(0);
  const rolar = useRolagem(rolagem, { duracaoSegundos: versao?.duracaoSegundos, musica: undefined, guiada: false });
  useTeclado((c) => { if (c === 'proxima' || c === 'anterior') rolar.virar(c, fimDaFolha.current); }, { umaPorVez: true });
  useTelaAcesa();

  return (
    <View style={estilos.tela}>
      <View style={estilos.barra}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo} numberOfLines={1} accessibilityRole="header">{musica.titulo}</Text>
            {!!ajuste && <Texto suave>{`O tom de sempre é ${deSempre}`}</Texto>}
          </View>
          {muda && <Redondo rotulo="Descer meio tom" texto="−" aoTocar={() => setAjuste((a) => (a - 1) % 12)} />}
          <View style={estilos.tom} accessibilityLabel={`Tom ${tom ?? 'não informado'}`}><Text style={estilos.textoTom}>{tom ?? '–'}</Text></View>
          {muda && <Redondo rotulo="Subir meio tom" texto="+" aoTocar={() => setAjuste((a) => (a + 1) % 12)} />}
        </View>
        <View style={estilos.linha}>
          <View style={{ flex: 1, flexDirection: 'row' }}><Acao titulo="Outra música" aoTocar={aoTrocar} /></View>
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
      </View>
      <ScrollView key={versaoId} ref={rolagem} {...rolar.propsDaFolha} style={{ flex: 1 }} contentContainerStyle={estilos.conteudo}>
        {versoes.length > 1 && <Pilulas opcoes={versoes.map((v) => ({ valor: v.id, rotulo: v.nome }))} valor={versaoId} aoEscolher={(v) => { setVersaoId(v); setAjuste(0); setPulsando(false); }} />}
        {versao && <MapaEmFila mapa={versao.mapa} meus={[]} />}
        {versao?.observacoes && <Texto>{versao.observacoes}</Texto>}
        {versao?.bpm && <Metronomo mudo bpm={versao.bpm} compasso={versao.compasso} tocando={pulsando} aoAlternar={() => setPulsando((p) => !p)} />}
        {!!versaoId && letra.isPending && <ActivityIndicator color={cores.primaria} />}
        {letra.isError && <Aviso>Não consegui carregar a cifra.</Aviso>}
        {(!versaoId || (letra.isSuccess && !cifra)) && <Texto>Esta música ainda não tem letra e cifra guardadas.</Texto>}
        <View style={estilos.folha} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; fimDaFolha.current = y + height; }}>
          {cifra && <FolhaLetra letra={cifra} tom={capo ? tomComCapo(tom, capo) : tom} escala={tamanho} mudo />}
        </View>
        {!!cultoId && <PorNaLista musica={musica} versaoId={versaoId} tom={tom} cultoId={cultoId} igrejaId={igrejaId} token={token} />}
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
  folha: { paddingLeft: 10 },
  resultado: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: cores.primariaFundo, gap: 2 },
  textoResultado: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
});
