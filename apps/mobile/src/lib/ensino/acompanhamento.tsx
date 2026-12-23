import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes } from '../tema';
import { sonsDoCompasso, TEMPOS } from './improviso';
import { audio, clique, tocarNota, tocarPeca } from './som';

/** Folga para marcar o próximo compasso: com a tela ocupada, o som não pode atrasar. */
const FOLGA = 0.4;

/** Repete os acordes até parar, depois de um compasso de contagem. Devolve o compasso que soa (-1 na contagem) ou nulo parado. */
export function useAcompanhamento(acordes: string[], bpm: number, tocando: boolean): number | null {
  const [compasso, setCompasso] = useState<number | null>(null);
  useEffect(() => {
    const ctx = tocando ? audio() : null;
    if (!ctx) return;
    const dura = (TEMPOS * 60) / bpm;
    const contagem = ctx.currentTime + 0.1;
    const inicio = contagem + dura;
    for (let t = 0; t < TEMPOS; t++) clique(contagem + (t * dura) / TEMPOS, t === 0);
    let n = 0;
    let soando: { ate: number; parar: () => void }[] = [];
    const marcar = () => {
      // Aba parada em segundo plano: pula os compassos que já passaram em vez de tocar todos juntos.
      n = Math.max(n, Math.ceil((ctx.currentTime - inicio) / dura));
      while (inicio + n * dura < ctx.currentTime + FOLGA) {
        const comeca = inicio + n * dura;
        for (const s of sonsDoCompasso(acordes[n % acordes.length]!, bpm)) {
          const parar = 'peca' in s ? tocarPeca(s.peca, comeca + s.em, s.volume) : tocarNota(s.nota, s.dura, comeca + s.em, s.volume);
          soando.push({ ate: comeca + dura + 1, parar });
        }
        n += 1;
      }
      soando = soando.filter((s) => s.ate > ctx.currentTime);
      const agora = Math.floor((ctx.currentTime - inicio) / dura);
      setCompasso(agora < 0 ? -1 : agora % acordes.length);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); soando.forEach((s) => s.parar()); setCompasso(null); };
  }, [acordes, bpm, tocando]);
  return compasso;
}

/** A sequência em fila, com o acorde que soa aceso. `daVez` conta a partir de zero. */
export function AcordesNaVez({ acordes, daVez }: { acordes: string[]; daVez: number | null }) {
  return (
    <View style={estilos.fila}>
      {acordes.map((a, i) => (
        <View key={i} style={[estilos.acorde, i === daVez && estilos.aceso]}>
          <Text style={[estilos.nome, i === daVez && { color: cores.sobrePrimaria }]}>{a}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  acorde: { flexGrow: 1, flexBasis: 60, minHeight: 48, borderRadius: 14, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  aceso: { backgroundColor: cores.primaria },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
});
