import { tr } from '@/lib/idioma';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { golpeDoMetronomo } from '@/lib/ensino/ferramentas';
import { audio, clique } from '@/lib/ensino/som';
import { cores, espaco, fontes } from '@/lib/tema';
import { pulsosDoCompasso } from './dados';

/**
 * Toca o clique e diz em que pulso está; -1 é nenhum. Os cliques são marcados no relógio do áudio
 * com folga de 0,3 s, para o tempo não balançar quando a tela está ocupada.
 */
export function usarClique({ bpm, pulsos, tocando, mudo = false, partes = 1 }: {
  bpm: number; pulsos: number; tocando: boolean; mudo?: boolean;
  /** Em quantas partes dividir cada pulso. As do meio soam mais baixo. */
  partes?: number;
}): number {
  const [pulso, setPulso] = useState(-1);

  useEffect(() => {
    if (!tocando) return;
    const ctx = audio();
    if (!ctx) return;
    const passo = 60 / bpm / partes;
    const baixinho = ctx.createGain();
    baixinho.gain.value = 0.35;
    baixinho.connect(ctx.destination);
    const inicio = ctx.currentTime + 0.1;
    let n = 0;
    const marcar = () => {
      // Aba parada em segundo plano: pula os pulsos que já passaram em vez de tocar todos juntos.
      n = Math.max(n, Math.ceil((ctx.currentTime - inicio) / passo));
      while (inicio + n * passo < ctx.currentTime + 0.3) {
        const { tipo } = golpeDoMetronomo(n, pulsos, partes);
        if (!mudo) clique(inicio + n * passo, tipo === 'forte', tipo === 'meio' ? baixinho : undefined);
        n += 1;
      }
      const agora = Math.floor((ctx.currentTime - inicio) / passo);
      setPulso(agora < 0 ? -1 : golpeDoMetronomo(agora, pulsos, partes).pulso);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); baixinho.disconnect(); setPulso(-1); };
  }, [tocando, bpm, pulsos, mudo, partes]);
  return pulso;
}

/** Metrônomo da música. */
export function Metronomo({ bpm, compasso, tocando, aoAlternar, mudo = false, partes }: {
  bpm: number; compasso: string | null; tocando: boolean; aoAlternar: () => void;
  /** Só a luz, sem clique: para usar no culto. */
  mudo?: boolean;
  /** Em quantas partes dividir cada pulso. */
  partes?: number;
}) {
  const pulsos = pulsosDoCompasso(compasso);
  const pulso = usarClique({ bpm, pulsos, tocando, mudo, partes });

  return (
    <View style={{ gap: espaco.p }}>
      <Botao secundario titulo={tocando ? tr('Parar o metrônomo') : tr('Metrônomo {0}em {1} BPM', mudo ? tr('sem som ') : '', bpm)} onPress={aoAlternar} />
      {tocando && <LuzesDoPulso pulsos={pulsos} aceso={pulso} />}
    </View>
  );
}

/** Uma luz por pulso do compasso. `aceso` conta a partir de zero; -1 é nenhuma. */
export function LuzesDoPulso({ pulsos, aceso }: { pulsos: number; aceso: number }) {
  return (
    <View style={estilos.fila} accessibilityLabel={tr('Compasso de {0} pulsos', pulsos)}>
      {Array.from({ length: pulsos }, (_, i) => (
        <View key={i} style={[estilos.pulso, i === aceso && estilos.aceso]}>
          <Text style={[estilos.numero, i === aceso && { color: cores.sobrePrimaria }]}>{i + 1}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: espaco.p },
  pulso: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  aceso: { backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
});
