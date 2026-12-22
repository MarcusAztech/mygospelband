import { useEffect, useRef } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Image, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { fontes } from '../tema';
import { comandoDaTecla, tamanhoDaLetra, type Comando, type TelaTelao } from './telao';

/** O telão tem letra branca em fundo escuro, seja qual for o tema do app: é o que se lê de longe e não ofusca. */
export const PRETO = '#000000';
export const BRANCO = '#FFFFFF';

/** O que as duas janelas trocam: o controle manda a tela; o telão pede a atual e repassa o teclado. */
export type RecadoTelao = { tipo: 'tela'; tela: TelaTelao | null } | { tipo: 'cheguei' } | { tipo: 'comando'; comando: Comando };

/** Conversa entre as janelas do mesmo navegador, sem passar pela internet. Fora do navegador, não faz nada. */
export function useCanalTelao(cultoId: string, aoReceber: (r: RecadoTelao) => void) {
  const canal = useRef<BroadcastChannel | null>(null);
  const ouvir = useRef(aoReceber);
  useEffect(() => { ouvir.current = aoReceber; });
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const c = new BroadcastChannel(`mgb-telao-${cultoId}`);
    c.onmessage = (e: MessageEvent<RecadoTelao>) => ouvir.current(e.data);
    canal.current = c;
    return () => { canal.current = null; c.close(); };
  }, [cultoId]);
  return (r: RecadoTelao) => canal.current?.postMessage(r);
}

export function useTeclado(aoComando: (c: Comando) => void, { umaPorVez = false } = {}) {
  const agir = useRef(aoComando);
  useEffect(() => { agir.current = aoComando; });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const ouvir = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Escrevendo um aviso, o espaço e a letra B são texto.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const c = comandoDaTecla(e.key);
      if (!c) return;
      // Antes dos botões: a barra de espaço avança a letra em vez de apertar o último botão tocado.
      e.preventDefault();
      e.stopPropagation();
      // Pé que ficou no pedal conta como uma pisada só.
      if (umaPorVez && e.repeat) return;
      agir.current(c);
    };
    window.addEventListener('keydown', ouvir, true);
    return () => window.removeEventListener('keydown', ouvir, true);
  }, [umaPorVez]);
}

/** Cada tela aberta segura a sua trava no celular. */
let telasAcesas = 0;

/** Não deixa a tela apagar no meio do culto. O navegador solta a trava quando a aba some; por isso pede de novo na volta. */
export function useTelaAcesa() {
  useEffect(() => {
    if (Platform.OS !== 'web') {
      const dona = `mgb-${++telasAcesas}`;
      void activateKeepAwakeAsync(dona).catch(() => {});
      return () => { void deactivateKeepAwake(dona).catch(() => {}); };
    }
    if (!('wakeLock' in navigator)) return;
    let trava: WakeLockSentinel | null = null;
    let fim = false;
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return;
      const nova = await navigator.wakeLock.request('screen').catch(() => null);
      if (fim) void nova?.release();
      else trava = nova;
    };
    void pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => { fim = true; document.removeEventListener('visibilitychange', pedir); void trava?.release(); };
  }, []);
}

/** A letra no maior tamanho que cabe. `null` é a tela apagada. `imagem` é o arquivo já baixado; sem ele, fica a cor. */
export function LetraNoTelao({ tela, imagem, largura, altura }: { tela: TelaTelao | null; imagem?: string; largura?: number; altura?: number }) {
  const janela = useWindowDimensions();
  const l = largura ?? janela.width;
  const a = altura ?? janela.height;
  const fontSize = tela ? tamanhoDaLetra(tela.linhas, l, a, tela.maiusculas) : 0;
  return (
    <View style={[estilos.tela, { width: l, height: a, backgroundColor: tela?.fundo ?? PRETO }]}>
      {tela?.imagem && imagem && (
        <>
          <Image source={{ uri: imagem }} resizeMode="cover" accessible={false} style={{ position: 'absolute', width: l, height: a }} />
          {/* Mesmo sobre uma foto toda branca, a letra branca continua legível. */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
        </>
      )}
      {tela?.linhas.map((linha, n) => <Text key={n} style={[estilos.linha, { fontSize, lineHeight: fontSize * 1.3 }, tela.maiusculas && { textTransform: 'uppercase' }]}>{linha}</Text>)}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { backgroundColor: PRETO, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  linha: { fontFamily: fontes.textoForte, color: BRANCO, textAlign: 'center' },
});
