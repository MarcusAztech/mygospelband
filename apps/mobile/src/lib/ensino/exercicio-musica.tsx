import { type Exercicio, PecaBateria } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes, raio } from '../tema';
import { TicoDiz } from '../tico';
import { avaliarMusica, type Batido } from './avaliacao';
import { NOME_PECA, pecaDaTecla, pecaDoMidi, TECLAS } from './bateria';
import { medida } from './compasso';
import { useEscuta } from './microfone';
import { useMidi } from './midi';
import { brilho, OuvinteAtaques, volume } from './ouvido';
import { audio, clique, tocarPeca } from './som';

type Musica = Extract<Exercicio, { tipo: 'musica' }>;
/** Como foi a última passada. `completa` é falso para quem parou no meio. */
export interface Passada { completa: boolean; partes: { nome: string; nota: number | null }[] }
type Resultado = ReturnType<typeof avaliarMusica>;

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
const ANTES = 600;
/** Antecedência para agendar cada clique: ele sai na hora mesmo se a tela engasgar, e "Parar" cala os próximos. */
const FOLGA = 200;
/** As notas de um mesmo acorde chegam pelo MIDI com poucos ms de diferença: contam como um toque. */
const MESMO_ACORDE = 60;

/** A música do começo ao fim, com o mapa andando na tela. A pessoa toca a própria cifra; o app confere o tempo. */
export function ExercicioMusica({ ex, aoTerminar, aoAparelho, aoPassar }: {
  ex: Musica; aoTerminar: (nota: number) => void; aoAparelho: (a: string) => void; aoPassar?: (p: Passada) => void;
}) {
  const bateria = ex.golpes.some((g) => g.peca);
  const m = medida(ex.compasso);
  const porTempo = 60_000 / ex.bpm;
  const temposDoCompasso = m.passosPorCompasso / m.passosPorTempo;
  /** Tempo atual da música; negativo na contagem e nulo com tudo parado. */
  const [tempo, setTempo] = useState<number | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [entrada, setEntrada] = useState<'instrumento' | 'tela'>('instrumento');
  const [fone, setFone] = useState<'sim' | 'nao'>('nao');
  const toques = useRef<Batido[]>([]);
  const inicio = useRef(0);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ataques = useRef(new OuvinteAtaques());

  const registrar = (b: Batido) => { if (valendo.current) toques.current.push(b); };
  const midi = useMidi((e) => {
    if (e.tipo !== 'toque') return;
    if (bateria) { const peca = pecaDoMidi(e.nota); if (peca) registrar({ t: e.t, peca }); return; }
    const ultimo = toques.current.at(-1);
    if (!ultimo || e.t - ultimo.t > MESMO_ACORDE) registrar({ t: e.t });
  });
  const peloMicrofone = !bateria && !midi.aparelho && entrada === 'instrumento';
  const naTela = !bateria && entrada === 'tela';
  const escuta = useEscuta(1024, (buf, _taxa, t) => {
    if (ataques.current.quadro(t, volume(buf), brilho(buf)) && peloMicrofone) registrar({ t });
  });

  const tocarNaTela = useRef((peca?: PecaBateria) => {
    if (valendo.current) toques.current.push({ t: performance.now(), peca });
    if (peca) tocarPeca(peca);
  });

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!bateria || typeof window === 'undefined' || !window.addEventListener) return;
    const aoApertar = (e: KeyboardEvent) => {
      const peca = e.repeat ? null : pecaDaTecla(e.key);
      if (peca) tocarNaTela.current(peca);
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [bateria]);

  /** `ate` em tempos: quem para no meio é avaliado só até ali. */
  const encerrar = (ate: number) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    valendo.current = false;
    setTempo(null);
    const golpes = ex.golpes.filter((g) => g.tempo < ate);
    if (golpes.length === 0) return;
    const fim = inicio.current + ate * porTempo;
    const r = avaliarMusica(ex.bpm, golpes, ex.partes.filter((p) => p.tempo < ate), inicio.current, toques.current.filter((x) => x.t < fim), peloMicrofone, ate < ex.tempos);
    setResultado(r);
    aoPassar?.({ completa: ate >= ex.tempos, partes: r.porParte });
    aoTerminar(r.nota);
  };

  const comecar = async () => {
    if (peloMicrofone && !(await escuta.ligar())) return;
    aoAparelho(peloMicrofone ? 'microfone' : midi.aparelho ? `midi:${midi.aparelho}` : 'tela');
    const ctx = audio();
    const porPasso = porTempo / m.passosPorTempo;
    toques.current = [];
    setResultado(null);
    inicio.current = performance.now() + ANTES + m.passosDaContagem * porPasso;
    valendo.current = true;
    setTempo(-m.passosDaContagem / m.passosPorTempo);
    const em = (quando: number, f: () => void) => timers.current.push(setTimeout(f, quando - performance.now()));
    // Sem fone, o microfone ouviria os cliques como se fossem toques: depois da contagem, só a tela marca.
    const comClique = !peloMicrofone || fone === 'sim';
    for (let i = -m.passosDaContagem; i < ex.tempos * m.passosPorTempo; i++) {
      const hora = inicio.current + i * porPasso;
      const som = i < 0 || comClique ? m.clique(i) : null;
      if (som && ctx) em(hora - FOLGA, () => clique(ctx.currentTime + Math.max(0, hora - performance.now()) / 1000, som === 'forte'));
      if (i % m.passosPorTempo === 0) em(hora, () => setTempo(i / m.passosPorTempo));
    }
    em(inicio.current + ex.tempos * porTempo + 150, () => encerrar(ex.tempos));
  };

  const tocando = tempo !== null;
  const n = ex.partes.findLastIndex((p) => p.tempo <= Math.max(0, tempo ?? 0));
  const parte = ex.partes[n]!;
  const proxima = ex.partes[n + 1];
  const compasso = Math.floor((Math.max(0, tempo ?? 0) - parte.tempo) / temposDoCompasso) + 1;
  const pulso = tocando ? ((tempo % temposDoCompasso) + temposDoCompasso) % temposDoCompasso : -1;

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.agora}>
        <Text style={estilos.legenda}>{!tocando ? 'Começa em' : tempo < 0 ? 'Prepare' : `Compasso ${compasso} de ${parte.compassos}`}</Text>
        <Text style={estilos.parte}>{parte.nome}</Text>
        {parte.observacao && <Text style={estilos.legenda}>{parte.observacao}</Text>}
        <View style={estilos.pulsos}>
          {Array.from({ length: temposDoCompasso }, (_, i) => <View key={i} style={[estilos.pulso, i === pulso && (i === 0 ? estilos.um : estilos.outro)]} />)}
        </View>
        <Text style={estilos.legenda}>{proxima ? `Depois: ${proxima.nome}` : 'Última parte'}</Text>
      </View>
      <View style={estilos.trilho} accessibilityRole="progressbar" accessibilityLabel="Quanto da música já passou">
        <View style={[estilos.barra, { width: `${(Math.max(0, tempo ?? 0) / ex.tempos) * 100}%` }]} />
      </View>

      {!tocando && !bateria && !midi.aparelho && (
        <Pilulas valor={entrada} aoEscolher={setEntrada} opcoes={[{ valor: 'instrumento', rotulo: 'Com o instrumento' }, { valor: 'tela', rotulo: 'Tocando na tela' }]} />
      )}
      {!tocando && peloMicrofone && (
        <>
          <Pilulas valor={fone} aoEscolher={setFone} opcoes={[{ valor: 'nao', rotulo: 'Sem fone' }, { valor: 'sim', rotulo: 'Estou de fone' }]} />
          <Text style={estilos.legenda}>{fone === 'sim' ? 'Com fone, o clique toca até o fim.' : 'Sem fone, o clique toca só na contagem. Depois, siga a tela.'}</Text>
        </>
      )}
      {!tocando && midi.aparelho && <Text style={estilos.legenda}>{`Ligado: ${midi.aparelho}`}</Text>}
      {!tocando && bateria && !midi.aparelho && <Text style={estilos.legenda}>Ligue a bateria eletrônica no USB, toque nas peças da tela ou use as teclas.</Text>}
      {(bateria || naTela) && (
        <View style={estilos.pulsos}>
          {(bateria ? PecaBateria.options.filter((p) => ex.golpes.some((g) => g.peca === p)) : [undefined]).map((p) => (
            <View key={p ?? 'tela'} role="button" aria-label={p ? NOME_PECA[p] : 'Tocar'} style={[estilos.peca, SO_WEB]}
              onPointerDown={(e) => { e.preventDefault?.(); tocarNaTela.current(p); }}>
              <Text style={estilos.nomePeca}>{p ? NOME_PECA[p] : 'Toque aqui no tempo 1'}</Text>
              {p && <Text style={estilos.legenda}>{`tecla ${TECLAS[p]}`}</Text>}
            </View>
          ))}
        </View>
      )}
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}

      {resultado && (
        <>
          {resultado.porParte.map((p, i) => (
            <View key={i} style={estilos.linha}>
              <Text style={estilos.nome}>{p.nome}</Text>
              <Text style={estilos.nota}>{p.nota ?? 'não tocou'}</Text>
            </View>
          ))}
          <TicoDiz humor={resultado.nota >= 80 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>
        </>
      )}
      {tocando
        ? <Botao variante="secundario" titulo="Parar aqui" onPress={() => encerrar(Math.max(0, (performance.now() - inicio.current) / porTempo - 0.5))} />
        : <Botao titulo={resultado ? 'Tentar de novo' : `Começar (${m.cliquesDaContagem} cliques de contagem)`} variante={resultado ? 'secundario' : 'primario'} onPress={comecar} />}
    </View>
  );
}

const estilos = StyleSheet.create({
  agora: { alignItems: 'center', gap: espaco.p, paddingVertical: espaco.p },
  parte: { fontFamily: fontes.tituloForte, fontSize: 34, color: cores.primariaTexto, textAlign: 'center' },
  legenda: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave, textAlign: 'center' },
  pulsos: { flexDirection: 'row', gap: 10 },
  pulso: { width: 26, height: 26, borderRadius: 13, backgroundColor: cores.neutroSuave },
  um: { backgroundColor: cores.primaria },
  outro: { backgroundColor: cores.ambar },
  peca: { flex: 1, minHeight: 80, borderRadius: 16, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: espaco.p },
  nomePeca: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto, textAlign: 'center' },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: espaco.p },
  nome: { flex: 1, fontFamily: fontes.textoMedio, color: cores.texto },
  nota: { fontFamily: fontes.textoForte, color: cores.primariaTexto },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
});
