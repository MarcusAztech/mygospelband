import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { api } from '@/lib/api';
import { SinalDaBanda } from '@/lib/banda/sinal';
import { useTelaoDaBanda } from '@/lib/banda/usar-telao-da-banda';
import { criarEscolha } from '@/lib/guardar-escolha';
import { tamanhoNoPalco, telaDoPalco, type TelaDoPalco } from '@/lib/musicas/palco';
import { BRANCO, PRETO, useCanalTelao, useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import { acharTela, ehAvisoAvulso, telasDoCulto, type TelaTelao } from '@/lib/musicas/telao';
import { useTelaRemota } from '@/lib/musicas/telao-remoto';
import { useSessao } from '@/lib/sessao';
import { espaco, fontes } from '@/lib/tema';

// Como o telão, o monitor é sempre escuro: lê-se de longe e não joga luz no palco.
const ACORDE = '#FFD54A';
const APAGADO = '#B8B8C4';
const NENHUMA: TelaTelao[] = [];
const useMostrar = criarEscolha('mgb.palco', ['acordes', 'letra']);

/**
 * Monitor virado para o palco: a letra de agora com os acordes, o que vem depois, o tom, a hora e os recados de quem lidera.
 * Segue o telão do app. Sem ele (a igreja projeta por outro programa), segue a faixa guia ou quem passar aqui, pelas setas ou pelo pedal.
 */
export default function Palco() {
  const { culto: cultoId, igrejaId } = useLocalSearchParams<{ culto: string; igrejaId: string }>();
  const { token } = useSessao();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, cultoId], queryFn: () => api.letrasDoCulto(token!, igrejaId, cultoId), enabled: !!token });
  const repertorio = cultos.data?.itens.find((c) => c.id === cultoId)?.repertorio;
  const [noAr, setNoAr] = useState<TelaTelao | null>(null);
  const [apagado, setApagado] = useState(false);
  const receber = (t: TelaTelao | null) => {
    setApagado(!t);
    // Telão apagado ou aviso do carro mal estacionado são para a igreja: a banda segue com os acordes na frente.
    if (t && !ehAvisoAvulso(t)) setNoAr(t);
  };
  const [nestaMaquina, setNestaMaquina] = useState(false);
  const enviar = useCanalTelao(cultoId ?? '', (r) => { if (r.tipo === 'tela') { setNestaMaquina(true); receber(r.tela); } });
  useEffect(() => { enviar({ tipo: 'cheguei' }); }, [cultoId]);
  const sinal = useTelaRemota({ token, igrejaId, cultoId }, receber);
  const peloTelao = nestaMaquina || sinal === 'no ar';
  const telas = useMemo(() => (repertorio && letras.data ? telasDoCulto(repertorio, letras.data.itens) : NENHUMA), [repertorio, letras.data]);
  const banda = useTelaoDaBanda({ token, igrejaId, cultoId }, peloTelao ? NENHUMA : telas, (i) => setNoAr(telas[i]!));
  useEffect(() => { if (!peloTelao && telas.length > 0) setNoAr((t) => t ?? telas[0]!); }, [peloTelao, telas]);
  const lugar = noAr ? acharTela(telas, noAr) : -1;
  const passar = (passo: 1 | -1) => {
    const outra = telas[lugar + passo];
    if (outra) { banda.pegar(); setNoAr(outra); }
  };
  useTeclado((comando) => {
    if (comando === 'sair') return;
    if (nestaMaquina) enviar({ tipo: 'comando', comando });
    // Quem comanda está em outro aparelho: daqui ninguém tira a banda do lugar.
    else if (!peloTelao && comando !== 'apagar') passar(comando === 'proxima' ? 1 : -1);
  });
  const router = useRouter();
  useTelaAcesa();
  const [escolha, escolher] = useMostrar();
  const comAcordes = escolha !== 'letra';
  const tela = useMemo(() => telaDoPalco(repertorio ?? [], letras.data?.itens ?? [], noAr), [repertorio, letras.data, noAr]);
  const { width, height } = useWindowDimensions();
  const pequeno = Math.max(16, Math.min(width, height) * 0.04);

  return (
    <Pressable accessibilityLabel={tr('Tela do palco. Toque para usar a tela cheia.')} style={estilos.tela}
      onPress={() => { if (typeof document !== 'undefined' && !document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); }}>
      <Stack.Screen options={{ headerShown: false, title: tr('Tela do palco') }} />
      <View style={estilos.topo}>
        <Text style={[estilos.titulo, { fontSize: pequeno * 1.2 }]} numberOfLines={1}>
          {tela.item ? `${tela.item.titulo}${tela.item.canta ? ` · ${tela.item.canta.nome.split(' ')[0]}` : ''}` : ''}
        </Text>
        {tela.item?.tom && <Text style={[estilos.tom, { fontSize: pequeno * 1.6 }]} accessibilityLabel={tr('Tom {0}', tela.item.tom)}>{tela.item.tom}</Text>}
        {apagado && peloTelao && noAr && <Text style={[estilos.relogio, { fontSize: pequeno * 0.8 }]}>{tr('Telão apagado')}</Text>}
        <Relogio tamanho={pequeno * 1.2} />
      </View>
      <SinalDaBanda token={token} igrejaId={igrejaId} cultoId={cultoId} tamanho={pequeno * 1.6} />
      <View style={estilos.agora}>
        {!token ? <Text style={[estilos.recado, { fontSize: pequeno }]}>{tr('Entre com seu e-mail neste aparelho para usar a tela do palco.')}</Text>
          : noAr ? <Agora tela={tela} noAr={noAr} comAcordes={comAcordes} largura={width - 2 * espaco.m} altura={height * 0.62} />
            : <Text style={[estilos.recado, { fontSize: pequeno }]}>{letras.isError || cultos.isError ? tr('Não consegui carregar as cifras do culto.') : repertorio && repertorio.length === 0 ? tr('Repertório ainda não definido.') : tr('Carregando…')}</Text>}
      </View>
      <View style={estilos.pe}>
        <View style={estilos.oQueVem}>
          {tela.depois
            ? <Text style={[estilos.depois, { fontSize: pequeno }]} numberOfLines={2}>{tr('Depois{0}: {1}', tela.depois.parte ? ` · ${tela.depois.parte}` : '', tela.depois.linhas.join(' / '))}</Text>
            : tela.item && <Text style={[estilos.depois, { fontSize: pequeno }]} numberOfLines={2}>{tela.proxima ? tr('A seguir: {0}{1}', tela.proxima.titulo, tela.proxima.tom ? ` · ${tela.proxima.tom}` : '') : tr('Última música')}</Text>}
        </View>
        <View style={estilos.botoes}>
          {router.canGoBack() && <Botao texto={tr('Sair')} aoTocar={() => router.back()} />}
          {!peloTelao && banda.tocando && !banda.seguindo && <Botao texto={tr('Seguir a banda')} aoTocar={banda.voltar} />}
          {!peloTelao && telas.length > 1 && (
            <>
              <Botao texto="◀" rotulo={tr('Tela anterior')} aoTocar={() => passar(-1)} />
              <Botao texto="▶" rotulo={tr('Próxima tela')} aoTocar={() => passar(1)} />
            </>
          )}
          <Botao texto={comAcordes ? tr('Só a letra') : tr('Com acordes')} aoTocar={() => escolher(comAcordes ? 'letra' : 'acordes')} />
        </View>
      </View>
    </Pressable>
  );
}

const Botao = ({ texto, rotulo = texto, aoTocar }: { texto: string; rotulo?: string; aoTocar: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoTocar} style={estilos.botao}>
    <Text style={estilos.textoBotao}>{texto}</Text>
  </Pressable>
);

function Agora({ tela, noAr, comAcordes, largura, altura }: { tela: TelaDoPalco; noAr: TelaTelao; comAcordes: boolean; largura: number; altura: number }) {
  const acordes = comAcordes && !!tela.versos?.some((v) => v.some((p) => p.some((t) => t.acorde)));
  const fonte = tamanhoNoPalco(noAr.linhas, largura, altura, acordes);
  return (
    <>
      {noAr.parte && <Text style={[estilos.parte, { fontSize: Math.max(16, fonte * 0.5) }]}>{noAr.parte}</Text>}
      {acordes ? tela.versos!.map((v, n) => (
        <View key={n} style={estilos.verso}>
          {v.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {p.map((t, k) => (
                <View key={k}>
                  <Text style={[estilos.acorde, { fontSize: fonte * 0.75, lineHeight: fonte }]}>{t.acorde || ' '}</Text>
                  <Text style={[estilos.letra, { fontSize: fonte, lineHeight: fonte * 1.25 }]}>{t.texto.replaceAll(' ', '\u00a0')}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )) : noAr.linhas.map((l, n) => <Text key={n} style={[estilos.letra, { fontSize: fonte, lineHeight: fonte * 1.3 }]}>{l}</Text>)}
    </>
  );
}

function Relogio({ tamanho }: { tamanho: number }) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 5000); return () => clearInterval(t); }, []);
  return <Text style={[estilos.relogio, { fontSize: tamanho }]}>{`${agora.getHours()}`.padStart(2, '0')}:{`${agora.getMinutes()}`.padStart(2, '0')}</Text>;
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: PRETO, padding: espaco.m, gap: espaco.p },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m },
  titulo: { flex: 1, fontFamily: fontes.titulo, color: BRANCO },
  tom: { fontFamily: fontes.titulo, color: ACORDE },
  relogio: { fontFamily: fontes.textoForte, color: APAGADO },
  agora: { flex: 1, justifyContent: 'center', overflow: 'hidden' },
  parte: { fontFamily: fontes.textoForte, color: APAGADO },
  verso: { flexDirection: 'row', flexWrap: 'wrap' },
  acorde: { fontFamily: fontes.textoForte, color: ACORDE, paddingRight: 8 },
  letra: { fontFamily: fontes.textoForte, color: BRANCO },
  recado: { fontFamily: fontes.texto, color: APAGADO, textAlign: 'center' },
  pe: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  // No celular, os botões descem e este texto fica com a linha toda.
  oQueVem: { flexGrow: 1, flexShrink: 1, flexBasis: 260 },
  depois: { fontFamily: fontes.texto, color: APAGADO },
  botao: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: APAGADO },
  textoBotao: { fontFamily: fontes.textoForte, fontSize: 14, color: APAGADO },
});
