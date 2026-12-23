import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { type CompassoDaBanda, compassoDaBandaEm, compassoNoInstante, contagemDe, type ParteDaBanda, sonsDoCompasso, TEMPOS } from './improviso';
import { audio, clique, tocarNota, tocarPeca } from './som';

/** Folga para marcar o próximo compasso: com a tela ocupada, o som não pode atrasar. */
const FOLGA = 0.4;

/** Repete os acordes até parar, depois da contagem. Devolve o compasso que soa (-1 na contagem) e o andamento dele, ou nulo parado. */
export function useAcompanhamento(acordes: string[], bpm: number, tocando: boolean, compassoDaBanda: CompassoDaBanda, fora: ParteDaBanda | null, sobe: number): { compasso: number; bpm: number } | null {
  /** Contado do começo da banda, sem voltar a zero a cada volta. */
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const ctx = tocando ? audio() : null;
    if (!ctx) return;
    const tempos = TEMPOS[compassoDaBanda];
    const plano = { bpm, sobe, porVolta: acordes.length, tempos };
    const cliques = contagemDe(compassoDaBanda);
    const contagem = ctx.currentTime + 0.1;
    const inicio = contagem + (cliques * 60) / bpm;
    for (let t = 0; t < cliques; t++) clique(contagem + (t * 60) / bpm, t % tempos === 0);
    let marcados = 0;
    let soando: { ate: number; parar: () => void }[] = [];
    const marcar = () => {
      // Aba parada em segundo plano: pula os compassos que já passaram em vez de tocar todos juntos.
      const agora = compassoNoInstante(plano, ctx.currentTime - inicio);
      marcados = Math.max(marcados, agora + 1);
      for (let c = compassoDaBandaEm(plano, marcados); inicio + c.em < ctx.currentTime + FOLGA; c = compassoDaBandaEm(plano, ++marcados)) {
        const comeca = inicio + c.em;
        for (const s of sonsDoCompasso(acordes[marcados % acordes.length]!, c.bpm, compassoDaBanda, fora)) {
          const parar = 'peca' in s ? tocarPeca(s.peca, comeca + s.em, s.volume) : tocarNota(s.nota, s.dura, comeca + s.em, s.volume);
          soando.push({ ate: comeca + (tempos * 60) / c.bpm + 1, parar });
        }
      }
      soando = soando.filter((s) => s.ate > ctx.currentTime);
      setN(agora);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); soando.forEach((s) => s.parar()); setN(null); };
  }, [acordes, bpm, tocando, compassoDaBanda, fora, sobe]);
  if (n === null || !acordes.length) return null;
  const plano = { bpm, sobe, porVolta: acordes.length, tempos: TEMPOS[compassoDaBanda] };
  return n < 0 ? { compasso: -1, bpm } : { compasso: n % acordes.length, bpm: compassoDaBandaEm(plano, n).bpm };
}

/** O que fazer enquanto a banda conta. */
export const fraseDaContagem = (compasso: CompassoDaBanda) => `Conte ${contagemDe(compasso) === 3 ? 'três' : 'quatro'} e entre.`;

export function EscolherCompasso({ valor, aoEscolher }: { valor: CompassoDaBanda; aoEscolher: (c: CompassoDaBanda) => void }) {
  return <Pilulas valor={valor} aoEscolher={aoEscolher} opcoes={(Object.keys(TEMPOS) as CompassoDaBanda[]).map((c) => ({ valor: c, rotulo: c }))} />;
}

const SUBIDAS = [{ valor: '0', rotulo: 'Não muda' }, { valor: '2', rotulo: '+2 BPM' }, { valor: '5', rotulo: '+5 BPM' }];

/** Começa devagar e a banda acelera sozinha, uma volta depois da outra. */
export function EscolherSubida({ sobe, aoEscolher }: { sobe: number; aoEscolher: (bpm: number) => void }) {
  return (
    <>
      <Texto suave>Velocidade a cada volta da sequência</Texto>
      <Pilulas valor={String(sobe)} aoEscolher={(v) => aoEscolher(Number(v))} opcoes={SUBIDAS} />
    </>
  );
}

const SEM: { valor: ParteDaBanda | 'inteira'; rotulo: string }[] = [
  { valor: 'inteira', rotulo: 'Banda inteira' }, { valor: 'bateria', rotulo: 'Sem bateria' }, { valor: 'baixo', rotulo: 'Sem baixo' }, { valor: 'acordes', rotulo: 'Sem acordes' },
];

/** Tira da banda a parte que a pessoa vai tocar. */
export function EscolherParte({ fora, aoEscolher }: { fora: ParteDaBanda | null; aoEscolher: (p: ParteDaBanda | null) => void }) {
  return (
    <>
      <Texto suave>Tire da banda o que você vai tocar</Texto>
      <Pilulas valor={fora ?? 'inteira'} aoEscolher={(v) => aoEscolher(v === 'inteira' ? null : v)} opcoes={SEM} />
    </>
  );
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
