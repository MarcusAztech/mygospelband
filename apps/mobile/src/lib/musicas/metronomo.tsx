import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { audio, clique } from '@/lib/ensino/som';
import { cores, espaco, fontes } from '@/lib/tema';
import { pulsosDoCompasso } from './dados';

/**
 * Toca o clique e diz em que pulso está; -1 é nenhum. Os cliques são marcados no relógio do áudio
 * com folga de 0,3 s, para o tempo não balançar quando a tela está ocupada.
 */
export function usarClique({ bpm, pulsos, tocando, mudo = false }: { bpm: number; pulsos: number; tocando: boolean; mudo?: boolean }): number {
  const [pulso, setPulso] = useState(-1);

  useEffect(() => {
    if (!tocando) return;
    const ctx = audio();
    if (!ctx) return;
    const passo = 60 / bpm;
    const inicio = ctx.currentTime + 0.1;
    let n = 0;
    const marcar = () => {
      // Aba parada em segundo plano: pula os pulsos que já passaram em vez de tocar todos juntos.
      n = Math.max(n, Math.ceil((ctx.currentTime - inicio) / passo));
      while (inicio + n * passo < ctx.currentTime + 0.3) { if (!mudo) clique(inicio + n * passo, n % pulsos === 0); n += 1; }
      const agora = Math.floor((ctx.currentTime - inicio) / passo);
      setPulso(agora < 0 ? -1 : agora % pulsos);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); setPulso(-1); };
  }, [tocando, bpm, pulsos, mudo]);
  return pulso;
}

/** Metrônomo da música. */
export function Metronomo({ bpm, compasso, tocando, aoAlternar, mudo = false }: {
  bpm: number; compasso: string | null; tocando: boolean; aoAlternar: () => void;
  /** Só a luz, sem clique: para usar no culto. */
  mudo?: boolean;
}) {
  const pulsos = pulsosDoCompasso(compasso);
  const pulso = usarClique({ bpm, pulsos, tocando, mudo });

  return (
    <View style={{ gap: espaco.p }}>
      <Botao secundario titulo={tocando ? 'Parar o metrônomo' : `Metrônomo ${mudo ? 'sem som ' : ''}em ${bpm} BPM`} onPress={aoAlternar} />
      {tocando && <LuzesDoPulso pulsos={pulsos} aceso={pulso} />}
    </View>
  );
}

/** Uma luz por pulso do compasso. `aceso` conta a partir de zero; -1 é nenhuma. */
export function LuzesDoPulso({ pulsos, aceso }: { pulsos: number; aceso: number }) {
  return (
    <View style={estilos.fila} accessibilityLabel={`Compasso de ${pulsos} pulsos`}>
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
