import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { cores, espaco, fontes, raio } from '../tema';
import { atrasoDoSom } from './atraso-do-som';
import { medida } from './compasso';
import { audio, clique } from './som';

/** O que os exercícios de música inteira têm em comum: o relógio, o mapa andando na tela e as notas por parte. */

type MusicaInteira = Pick<Extract<Exercicio, { tipo: 'musica' }>, 'bpm' | 'compasso' | 'tempos' | 'partes'>;

const ANTES = 600;
/** Antecedência para agendar cada som: ele sai na hora mesmo se a tela engasgar, e "Parar" cala os próximos. */
const FOLGA = 200;

export function useAndamento(ex: MusicaInteira) {
  const m = medida(ex.compasso);
  const porTempo = 60_000 / ex.bpm;
  /** Tempo atual da música; negativo na contagem e nulo com tudo parado. */
  const [tempo, setTempo] = useState<number | null>(null);
  /** Instante do primeiro tempo, no relógio de performance.now(). */
  const inicio = useRef(0);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const parar = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    valendo.current = false;
    setTempo(null);
  };

  /** `aoCompasso` recebe a hora (relógio do AudioContext) de cada compasso, com os da contagem negativos. */
  const comecar = ({ comClique, aoFim, aoCompasso }: { comClique: boolean; aoFim: () => void; aoCompasso?: (compasso: number, quando: number) => void }) => {
    const ctx = audio();
    const porPasso = porTempo / m.passosPorTempo;
    // Tela, toques e voz seguem o que a pessoa ouve; só o som sai antes.
    const atraso = atrasoDoSom();
    inicio.current = performance.now() + atraso + ANTES + m.passosDaContagem * porPasso;
    valendo.current = true;
    setTempo(-m.passosDaContagem / m.passosPorTempo);
    const em = (quando: number, f: () => void) => timers.current.push(setTimeout(f, quando - performance.now()));
    const noAudio = (hora: number) => ctx!.currentTime + Math.max(0, hora - performance.now()) / 1000;
    for (let i = -m.passosDaContagem; i < ex.tempos * m.passosPorTempo; i++) {
      const hora = inicio.current + i * porPasso;
      const som = i < 0 || comClique ? m.clique(i) : null;
      if (som && ctx) em(hora - atraso - FOLGA, () => clique(noAudio(hora - atraso), som === 'forte'));
      if (aoCompasso && ctx && i % m.passosPorCompasso === 0) em(hora - atraso - FOLGA, () => aoCompasso(i / m.passosPorCompasso, noAudio(hora - atraso)));
      if (i % m.passosPorTempo === 0) em(hora, () => setTempo(i / m.passosPorTempo));
    }
    em(inicio.current + ex.tempos * porTempo + 150, aoFim);
  };

  return { tempo, tocando: tempo !== null, inicio, valendo, comecar, parar, cliques: m.cliquesDaContagem,
    segundosPorCompasso: (m.passosPorCompasso / m.passosPorTempo) * (porTempo / 1000),
    /** Quantos tempos já passaram, com um desconto para o golpe que ainda ia chegar. */
    ateAgora: () => Math.max(0, (performance.now() - inicio.current) / porTempo - 0.5) };
}

/** A parte atual, o compasso, os tempos acesos e o que vem depois. `semAcordes`: a tela já mostra o acorde da vez. */
export function MapaAndando({ ex, tempo, semAcordes }: { ex: MusicaInteira; tempo: number | null; semAcordes?: boolean }) {
  const m = medida(ex.compasso);
  const temposDoCompasso = m.passosPorCompasso / m.passosPorTempo;
  const tocando = tempo !== null;
  const n = ex.partes.findLastIndex((p) => p.tempo <= Math.max(0, tempo ?? 0));
  const parte = ex.partes[n]!;
  const proxima = ex.partes[n + 1];
  const compasso = Math.floor((Math.max(0, tempo ?? 0) - parte.tempo) / temposDoCompasso) + 1;
  const pulso = tocando ? ((tempo % temposDoCompasso) + temposDoCompasso) % temposDoCompasso : -1;
  return (
    <>
      <View style={estilos.agora}>
        <Text style={estilos.legenda}>{!tocando ? tr('Começa em') : tempo < 0 ? tr('Prepare') : tr('Compasso {0} de {1}', compasso, parte.compassos)}</Text>
        <Text style={estilos.parte}>{parte.nome}</Text>
        {parte.observacao && <Text style={estilos.legenda}>{parte.observacao}</Text>}
        {parte.acordes && !semAcordes && <Text style={estilos.acordes} accessibilityLabel={tr('Acordes desta parte: {0}', parte.acordes.join(', '))}>{parte.acordes.join('   ')}</Text>}
        <View style={estilos.pulsos}>
          {Array.from({ length: temposDoCompasso }, (_, i) => <View key={i} style={[estilos.pulso, i === pulso && (i === 0 ? estilos.um : estilos.outro)]}>
            <Text style={[estilos.numero, i === pulso && { color: i === 0 ? cores.sobrePrimaria : '#17162B' /* âmbar é claro nos dois temas */ }]}>{i + 1}</Text>
          </View>)}
        </View>
        <Text style={estilos.legenda}>{proxima ? tr('Depois: {0}{1}', proxima.nome, proxima.acordes ? tr(', começa em {0}', proxima.acordes[0]) : '') : tr('Última parte')}</Text>
      </View>
      <View style={estilos.trilho} accessibilityRole="progressbar" accessibilityLabel={tr('Quanto da música já passou')}>
        <View style={[estilos.barra, { width: `${(Math.max(0, tempo ?? 0) / ex.tempos) * 100}%` }]} />
      </View>
    </>
  );
}

/** `vazia`: o que dizer da parte sem nota. */
export function NotasPorParte({ partes, vazia }: { partes: { nome: string; nota: number | null }[]; vazia: string }) {
  return partes.map((p, i) => (
    <View key={i} style={estilos.linha}>
      <Text style={estilos.nome}>{p.nome}</Text>
      <Text style={estilos.nota}>{p.nota ?? vazia}</Text>
    </View>
  ));
}

export function BotaoAndamento({ andamento, deNovo, aoComecar, aoParar }: {
  andamento: ReturnType<typeof useAndamento>; deNovo: boolean; aoComecar: () => void; aoParar: (ate: number) => void;
}) {
  return andamento.tocando
    ? <Botao variante="secundario" titulo={tr('Parar aqui')} onPress={() => aoParar(andamento.ateAgora())} />
    : <Botao titulo={deNovo ? tr('Tentar de novo') : tr('Começar ({0} cliques antes)', andamento.cliques)} variante={deNovo ? 'secundario' : 'primario'} onPress={aoComecar} />;
}

const estilos = StyleSheet.create({
  agora: { alignItems: 'center', gap: espaco.p, paddingVertical: espaco.p },
  parte: { fontFamily: fontes.tituloForte, fontSize: 34, color: cores.primariaTexto, textAlign: 'center' },
  acordes: { fontFamily: fontes.titulo, fontSize: 20, lineHeight: 28, color: cores.texto, textAlign: 'center' },
  legenda: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave, textAlign: 'center' },
  pulsos: { flexDirection: 'row', gap: 10 },
  pulso: { width: 26, height: 26, borderRadius: 13, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  numero: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  um: { backgroundColor: cores.primaria, borderColor: cores.texto },
  outro: { backgroundColor: cores.ambar, borderColor: cores.texto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: espaco.p },
  nome: { flex: 1, fontFamily: fontes.textoMedio, color: cores.texto },
  nota: { fontFamily: fontes.textoForte, color: cores.primariaTexto },
});
