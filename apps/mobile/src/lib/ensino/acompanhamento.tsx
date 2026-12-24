import { tr } from '@/lib/idioma';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { type CompassoDaBanda, compassoDaBandaEm, compassoNoInstante, contagemDe, type JeitoDaBanda, jeitosDe, type ParteDaBanda, type PlanoDaBanda, sonsDoCompasso, TEMPOS } from './improviso';
import type { SomDaBatida } from './batidas';
import { sonsDosTrechos, type Trecho, trechoNoTempo } from './trechos';
import { audio, clique, tocarNota, tocarPeca } from './som';

/** Folga para marcar o próximo compasso: com a tela ocupada, o som não pode atrasar. */
const FOLGA = 0.4;

/** Onde o som está: o compasso contado do começo (-1 na contagem), em qual dos `passos` dele e o andamento. */
export interface Vez { compasso: number; passo: number; bpm: number }

/** Repete até parar, depois da contagem. `sons` monta cada compasso e não pode mudar a cada desenho da tela. Nulo parado. */
export function useVoltas({ bpm, sobe, porVolta, tempos, ate }: PlanoDaBanda, cliques: number, tocando: boolean, sons: (compasso: number, bpm: number) => SomDaBatida[], passos = 1): Vez | null {
  const [vez, setVez] = useState<Vez | null>(null);
  useEffect(() => {
    const ctx = tocando ? audio() : null;
    if (!ctx) return;
    const plano = { bpm, sobe, porVolta, tempos, ate };
    const contagem = ctx.currentTime + 0.1;
    const inicio = contagem + (cliques * 60) / bpm;
    for (let t = 0; t < cliques; t++) clique(contagem + (t * 60) / bpm, t % tempos === 0);
    // A tela só se desenha de novo quando muda o que ela mostra.
    const mostrar = (nova: Vez) => setVez((v) => (v && v.compasso === nova.compasso && v.passo === nova.passo ? v : nova));
    let marcados = 0;
    let soando: { ate: number; parar: () => void }[] = [];
    const marcar = () => {
      const agora = compassoNoInstante(plano, ctx.currentTime - inicio);
      // Aba parada em segundo plano: pula os compassos que já passaram em vez de tocar todos juntos.
      marcados = Math.max(marcados, agora + 1);
      for (let c = compassoDaBandaEm(plano, marcados); inicio + c.em < ctx.currentTime + FOLGA; c = compassoDaBandaEm(plano, ++marcados)) {
        const comeca = inicio + c.em;
        for (const s of sons(marcados, c.bpm)) {
          const parar = 'peca' in s ? tocarPeca(s.peca, comeca + s.em, s.volume) : tocarNota(s.nota, s.dura, comeca + s.em, s.volume);
          soando.push({ ate: comeca + (tempos * 60) / c.bpm + 1, parar });
        }
      }
      soando = soando.filter((s) => s.ate > ctx.currentTime);
      if (agora < 0) return mostrar({ compasso: -1, passo: 0, bpm });
      const c = compassoDaBandaEm(plano, agora);
      const passou = (ctx.currentTime - inicio - c.em) / ((tempos * 60) / c.bpm);
      mostrar({ compasso: agora, passo: Math.min(passos - 1, Math.max(0, Math.floor(passou * passos))), bpm: c.bpm });
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); soando.forEach((s) => s.parar()); setVez(null); };
  }, [bpm, sobe, porVolta, tempos, ate, cliques, tocando, sons, passos]);
  return vez;
}

/** Para a tela trocar de acorde no meio do compasso. */
const PARTES_DO_TEMPO = 2;

/** A banda repete os acordes, um texto por compasso. Devolve o compasso que soa (-1 na contagem), o pulso e o andamento dele, ou nulo parado. */
export function useAcompanhamento(acordes: string[], bpm: number, tocando: boolean, compassoDaBanda: CompassoDaBanda, fora: ParteDaBanda | null, sobe: number, jeito: JeitoDaBanda = 'comum'): { compasso: number; tempo: number; bpm: number } | null {
  const sons = useCallback((n: number, agora: number) => sonsDoCompasso(acordes[n % acordes.length]!, agora, compassoDaBanda, fora, jeito), [acordes, compassoDaBanda, fora, jeito]);
  const vez = useVoltas({ bpm, sobe, porVolta: acordes.length, tempos: TEMPOS[compassoDaBanda] }, contagemDe(compassoDaBanda), tocando, sons, TEMPOS[compassoDaBanda] * PARTES_DO_TEMPO);
  if (!vez || !acordes.length) return null;
  return { compasso: vez.compasso < 0 ? -1 : vez.compasso % acordes.length, tempo: vez.passo / PARTES_DO_TEMPO, bpm: vez.bpm };
}

/** A banda nos acordes da pessoa. `doAcorde` monta um compasso só daquele acorde. `daVez` é o acorde que soa, contado na sequência, ou nulo. */
export function useBandaNosAcordes({ trechos, compasso, bpm, sobe = 0, tocando, passos, doAcorde }: {
  trechos: Trecho[]; compasso: CompassoDaBanda; bpm: number; sobe?: number; tocando: boolean; passos: number; doAcorde: (acorde: number, bpm: number) => SomDaBatida[];
}): { vez: Vez | null; daVez: number | null } {
  const sons = useCallback((n: number, agora: number) => sonsDosTrechos(trechos, n, agora, (i) => doAcorde(i, agora)), [trechos, doAcorde]);
  const tempos = TEMPOS[compasso];
  const vez = useVoltas({ bpm, sobe, porVolta: (trechos.at(-1)?.compasso ?? 0) + 1, tempos }, contagemDe(compasso), tocando && trechos.length > 0, sons, passos);
  return { vez, daVez: vez && vez.compasso >= 0 && trechos.length ? trechoNoTempo(trechos, vez.compasso, (vez.passo * tempos) / passos) : null };
}

/** O que fazer enquanto a banda conta. */
export const fraseDaContagem = (compasso: CompassoDaBanda) => tr('Conte {0} e entre.', contagemDe(compasso) === 3 ? tr('três') : 'quatro');

export function EscolherCompasso({ valor, aoEscolher }: { valor: CompassoDaBanda; aoEscolher: (c: CompassoDaBanda) => void }) {
  return <Pilulas valor={valor} aoEscolher={aoEscolher} opcoes={(Object.keys(TEMPOS) as CompassoDaBanda[]).map((c) => ({ valor: c, rotulo: c }))} />;
}

const SUBIDAS = [{ valor: '0', rotulo: tr('Não muda') }, { valor: '2', rotulo: tr('+2 BPM') }, { valor: '5', rotulo: tr('+5 BPM') }];

/** Começa devagar e a banda acelera sozinha, uma volta depois da outra. */
export function EscolherSubida({ sobe, aoEscolher, titulo = tr('Velocidade a cada volta da sequência') }: { sobe: number; aoEscolher: (bpm: number) => void; titulo?: string }) {
  return (
    <>
      <Texto suave>{titulo}</Texto>
      <Pilulas valor={String(sobe)} aoEscolher={(v) => aoEscolher(Number(v))} opcoes={SUBIDAS} />
    </>
  );
}

const JEITO: Record<JeitoDaBanda, string> = { calma: tr('Calma'), comum: tr('Comum'), larga: tr('Larga'), animada: tr('Animada') };

/** O quanto a banda enche. Se o compasso não tem o jeito escolhido, ela toca o comum. */
export function EscolherJeito({ valor, compasso, aoEscolher }: { valor: JeitoDaBanda; compasso: CompassoDaBanda; aoEscolher: (j: JeitoDaBanda) => void }) {
  const tem = jeitosDe(compasso);
  return (
    <>
      <Texto suave>{tr('Jeito da banda')}</Texto>
      <Pilulas valor={tem.includes(valor) ? valor : 'comum'} aoEscolher={aoEscolher} opcoes={tem.map((j) => ({ valor: j, rotulo: JEITO[j] }))} />
    </>
  );
}

const SEM: { valor: ParteDaBanda | 'inteira'; rotulo: string }[] = [
  { valor: 'inteira', rotulo: tr('Banda inteira') }, { valor: 'bateria', rotulo: tr('Sem bateria') }, { valor: 'baixo', rotulo: tr('Sem baixo') }, { valor: 'acordes', rotulo: tr('Sem acordes') },
];

/** Tira da banda a parte que a pessoa vai tocar. */
export function EscolherParte({ fora, aoEscolher }: { fora: ParteDaBanda | null; aoEscolher: (p: ParteDaBanda | null) => void }) {
  return (
    <>
      <Texto suave>{tr('Tire da banda o que você vai tocar')}</Texto>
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
