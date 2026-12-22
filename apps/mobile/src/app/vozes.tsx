import { Naipe, type CantarEmVozes, type ParteEmVozes } from '@mgb/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { ExercicioCanto } from '@/lib/ensino/exercicios';
import { nomeComOitava } from '@/lib/ensino/extensao';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarSons } from '@/lib/ensino/som';
import { exercicioDaLinha, naipeDaVoz, NOME_DO_NAIPE, outrasVozes, sonsDaLinha, sonsDoCoro } from '@/lib/ensino/vozes';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Uma música aberta em quatro vozes: escolher a linha, ouvir e cantar sozinho ou junto com as outras. */
export default function TelaVozes() {
  const router = useRouter();
  const { token } = useSessao();
  const pedida = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const [musicaId, setMusicaId] = useState(pedida.musicaId);
  // O tom daquele culto só vale para a música que veio dele.
  const cultoId = musicaId === pedida.musicaId ? pedida.cultoId : undefined;
  const [escolhido, setEscolhido] = useState<Naipe | null>(null);
  const vozes = useQuery({
    queryKey: ['vozes', token, musicaId, cultoId], queryFn: () => api.cantarEmVozes(token!, { musicaId, cultoId }), enabled: !!token, placeholderData: keepPreviousData,
  });
  const minha = useQuery({ queryKey: ['minha-voz', token], queryFn: () => api.minhaVoz(token!), enabled: !!token });
  const medida = minha.data?.voz ?? null;
  const naipe = escolhido ?? (medida ? naipeDaVoz(medida) : 'contralto');

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Cantar em vozes', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Cantar em vozes">
          <Texto>Entre com seu e-mail para cantar com as músicas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && (vozes.isPending || minha.isPending) && <ActivityIndicator />}
      {vozes.isError && (
        <>
          <Aviso>{`Não consegui carregar as vozes. ${vozes.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => vozes.refetch()} />
        </>
      )}
      {vozes.data && !minha.isPending && (
        <>
          <TicoDiz humor="sorrindo">Montei estas linhas a partir da cifra. São um apoio para a melodia, não o arranjo da gravação.</TicoDiz>
          <Cartao titulo="A sua voz">
            <Pilulas opcoes={Naipe.options.map((n) => ({ valor: n, rotulo: NOME_DO_NAIPE[n] }))} valor={naipe} aoEscolher={setEscolhido} />
            {medida ? <Texto suave>{`Pela voz que você mediu, a sugestão é ${NOME_DO_NAIPE[naipeDaVoz(medida)].toLowerCase()}. Só você vê isto.`}</Texto> : (
              <>
                <Texto suave>Não sabe qual é a sua? Meça a voz e eu sugiro.</Texto>
                <Botao secundario titulo="Medir a minha voz" onPress={() => router.push('/minha-voz')} />
              </>
            )}
          </Cartao>
          <CartaoMusica key={vozes.data.musicaId ?? 'comum'} dados={vozes.data} naipe={naipe} aoTrocar={setMusicaId} />
        </>
      )}
    </Tela>
  );
}

function CartaoMusica({ dados: { musicas, musicaId, tom, partes }, naipe, aoTrocar }: { dados: CantarEmVozes; naipe: Naipe; aoTrocar: (id: string) => void }) {
  const [qual, setQual] = useState(0);
  const parte = partes[qual]!;
  return (
    <Cartao titulo={musicas.find((m) => m.id === musicaId)?.titulo ?? 'Um caminho comum'}>
      {musicas.length > 1 && <Pilulas opcoes={musicas.map((m) => ({ valor: m.id, rotulo: m.titulo }))} valor={musicaId} aoEscolher={aoTrocar} />}
      <Texto suave>{musicaId ? `No tom do culto, ${tom}.` : `Em ${tom}. Quando um culto tiver música com cifra salva, ela aparece aqui.`}</Texto>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.parte ?? `Parte ${i + 1}` }))} valor={String(qual)} aoEscolher={(v) => setQual(Number(v))} />}
      <Linha key={`${qual}-${naipe}`} parte={parte} naipe={naipe} />
    </Cartao>
  );
}

type Modo = 'sozinho' | 'junto';

function Linha({ parte: { acordes, cortada }, naipe }: { parte: ParteEmVozes; naipe: Naipe }) {
  const [modo, setModo] = useState<Modo | null>(null);
  const [semSom, setSemSom] = useState(false);
  const guardar = useGuardarPratica('vozes');
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const tocar = useCallback((sons: Parameters<typeof tocarSons>[0]) => {
    parar.current?.();
    // Ouvir no meio do exercício misturaria os dois sons.
    setModo(null);
    parar.current = tocarSons(sons);
    setSemSom(!parar.current);
  }, []);
  const cantar = (m: Modo) => { parar.current?.(); setModo(m); };
  const junto = modo === 'junto';
  // O exercício guarda as amostras por referência: não pode ganhar uma linha nova a cada desenho.
  const ex = useMemo(() => exercicioDaLinha(acordes, naipe, junto), [acordes, naipe, junto]);
  const outras = useMemo(() => (junto ? outrasVozes(acordes, naipe) : undefined), [acordes, naipe, junto]);

  return (
    <View style={{ gap: espaco.m }}>
      <View style={estilos.linha}>
        {acordes.map((a, i) => (
          <View key={i} style={estilos.passo} accessible accessibilityLabel={`${a.acorde}: ${nomeComOitava(a[naipe])}`}>
            <Text style={estilos.nota}>{nomeComOitava(a[naipe])}</Text>
            <Text style={estilos.acorde}>{a.acorde}</Text>
          </View>
        ))}
      </View>
      {cortada && <Texto suave>Esta parte continua. Aqui estão os oito primeiros acordes.</Texto>}
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para ouvir e cantar.</Aviso>}
      <Botao secundario titulo="Ouvir a minha linha" onPress={() => tocar(sonsDaLinha(acordes, naipe))} />
      <Botao secundario titulo="Ouvir as quatro vozes" onPress={() => tocar(sonsDoCoro(acordes, naipe))} />
      <Texto forte>Agora você:</Texto>
      <Pilulas opcoes={[{ valor: 'sozinho', rotulo: 'Ouvir e repetir' }, { valor: 'junto', rotulo: 'Com as outras vozes' }]} valor={modo} aoEscolher={cantar} />
      {/* Nota zero é silêncio ou microfone mudo: não conta como prática. */}
      {modo && <ExercicioCanto key={modo} ex={ex} outras={outras} alturaReal aoTerminar={(nota) => { if (nota > 0) guardar.mutate(nota); }} aoAparelho={() => {}} />}
      <DepoisDaPratica tipo="vozes" guardar={guardar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  passo: { minWidth: 62, paddingHorizontal: 8, paddingVertical: 6, alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  nota: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.primariaTexto },
  acorde: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
});
