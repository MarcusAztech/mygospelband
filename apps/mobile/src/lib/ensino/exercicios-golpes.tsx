import { type Exercicio, PecaBateria } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Pilulas } from '../pilulas';
import { cores, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { avaliarGolpes, type Batido, type Golpes } from './avaliacao';
import { NOME_PECA, pecaDaTecla, pecaDoMidi, TECLAS } from './bateria';
import { useEscuta } from './microfone';
import { useMidi } from './midi';
import { brilho, OuvinteAtaques, volume } from './ouvido';
import { audio, clique, tocarPeca } from './som';

/*
 * Tocar no tempo: a batida das cordas (microfone ou toque na tela) e a levada da bateria
 * (bateria eletrônica por MIDI, peças da tela ou teclas do computador).
 */

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
const CONTAGEM = 4;
const PASSOS_POR_COMPASSO = 8;

type Fase = 'parado' | 'contando' | 'tocando' | 'fim';
type Entrada = 'instrumento' | 'tela';

export function ExercicioGolpes({ ex, aoTerminar, aoAparelho }: {
  ex: Extract<Exercicio, { tipo: 'batida' | 'levada' }>; aoTerminar: (nota: number) => void; aoAparelho: (a: string) => void;
}) {
  const bateria = ex.tipo === 'levada';
  const [fase, setFase] = useState<Fase>('parado');
  /** Meio tempo atual; negativo durante a contagem. */
  const [passo, setPasso] = useState(0);
  const [resultado, setResultado] = useState<Golpes | null>(null);
  const [entrada, setEntrada] = useState<Entrada>('instrumento');
  const [fone, setFone] = useState<'sim' | 'nao'>('nao');
  const batidos = useRef<Batido[]>([]);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ataques = useRef(new OuvinteAtaques());
  const peloMicrofone = !bateria && entrada === 'instrumento';

  const registrar = (b: Batido) => { if (valendo.current) batidos.current.push(b); };

  const midi = useMidi((e) => {
    if (e.tipo !== 'toque') return;
    if (!bateria) return;
    const peca = pecaDoMidi(e.nota);
    if (peca) registrar({ t: e.t, peca });
  });
  const escuta = useEscuta(1024, (buf, _taxa, t) => {
    if (ataques.current.quadro(t, volume(buf), brilho(buf)) && peloMicrofone) registrar({ t });
  });

  const tocarNaTela = (peca?: PecaBateria) => {
    registrar({ t: performance.now(), peca });
    if (peca) tocarPeca(peca);
  };
  const naTela = useRef(tocarNaTela);
  naTela.current = tocarNaTela;

  useEffect(() => { if (midi.aparelho && bateria) aoAparelho(`midi:${midi.aparelho}`); }, [midi.aparelho, bateria, aoAparelho]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener || (!bateria && entrada !== 'tela')) return;
    const aoApertar = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (!bateria) { if (e.code === 'Space') { e.preventDefault(); naTela.current(); } return; }
      const peca = pecaDaTecla(e.key);
      if (peca) naTela.current(peca);
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [bateria, entrada]);

  const comecar = async () => {
    if (peloMicrofone && !(await escuta.ligar())) return;
    if (peloMicrofone) aoAparelho('microfone');
    else if (!midi.aparelho) aoAparelho('tela');
    const ctx = audio();
    batidos.current = [];
    setResultado(null);
    const intervalo = 60_000 / ex.bpm;
    const antes = 600;
    const inicio = performance.now() + antes + CONTAGEM * intervalo;
    // Sem fone, o microfone ouviria os cliques como se fossem golpes: depois da contagem, só a grade marca.
    const comClique = !peloMicrofone || fone === 'sim';
    for (let i = 0; i < CONTAGEM + (comClique ? ex.tempos : 0); i++) {
      clique((ctx?.currentTime ?? 0) + (antes + i * intervalo) / 1000, i % 4 === 0);
    }
    setPasso(-CONTAGEM * 2);
    setFase('contando');
    valendo.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    for (let i = -CONTAGEM * 2; i < ex.tempos * 2; i++) {
      timers.current.push(setTimeout(() => { setPasso(i); if (i === 0) setFase('tocando'); }, inicio - performance.now() + (i * intervalo) / 2));
    }
    timers.current.push(setTimeout(() => {
      valendo.current = false;
      // O que veio depois do último tempo (deixar soar, soltar a mão) não conta.
      const fim = inicio + ex.tempos * intervalo - intervalo / 4 + (peloMicrofone ? 120 : 0);
      const r = avaliarGolpes(ex.bpm, ex.golpes, inicio, batidos.current.filter((b) => b.t < fim), peloMicrofone);
      setResultado(r);
      setFase('fim');
      aoTerminar(r.nota);
    }, inicio - performance.now() + ex.tempos * intervalo + 300));
  };

  const parado = fase === 'parado' || fase === 'fim';
  const compasso = fase === 'tocando' ? Math.floor(passo / PASSOS_POR_COMPASSO) : 0;
  const compassos = Math.ceil((ex.tempos * 2) / PASSOS_POR_COMPASSO);
  const pecas = ex.tipo === 'levada' ? PecaBateria.options.filter((p) => ex.golpes.some((g) => g.peca === p)) : [];

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{fase === 'contando' ? `${Math.floor(passo / 2) + CONTAGEM + 1}` : fase === 'tocando' ? `${(Math.floor(passo / 2) % 4) + 1}` : `${ex.bpm}`}</Text>
        <Text style={estilos.passo}>{fase === 'contando' ? 'prepare' : fase === 'tocando' ? `compasso ${compasso + 1} de ${compassos}` : `batidas por minuto · ${compassos} compasso${compassos > 1 ? 's' : ''}`}</Text>
      </View>
      <Grade ex={ex} compasso={compasso} passo={fase === 'tocando' ? passo % PASSOS_POR_COMPASSO : null} pecas={pecas} />

      {bateria ? (
        <>
          <View style={estilos.pecas}>
            {pecas.map((p) => (
              <View key={p} role="button" aria-label={NOME_PECA[p]} style={[estilos.peca, SO_WEB]}
                onPointerDown={(e) => { e.preventDefault?.(); tocarNaTela(p); }}>
                <Text style={estilos.nomePeca}>{NOME_PECA[p]}</Text>
                <Text style={estilos.tecla}>{`tecla ${TECLAS[p]}`}</Text>
              </View>
            ))}
          </View>
          <Text style={estilos.aviso}>{midi.aparelho ? `Bateria ligada: ${midi.aparelho}` : 'Ligue a bateria eletrônica no USB, toque nas peças da tela ou use as teclas.'}</Text>
        </>
      ) : (
        <>
          {parado && <Pilulas valor={entrada} aoEscolher={setEntrada} opcoes={[{ valor: 'instrumento', rotulo: 'Com o instrumento' }, { valor: 'tela', rotulo: 'Tocando na tela' }]} />}
          {parado && entrada === 'instrumento' && (
            <Pilulas valor={fone} aoEscolher={setFone} opcoes={[{ valor: 'nao', rotulo: 'Sem fone' }, { valor: 'sim', rotulo: 'Estou de fone' }]} />
          )}
          {entrada === 'instrumento' && (
            <Text style={estilos.aviso}>{fone === 'sim' ? 'Com fone, o clique toca até o fim.' : 'Sem fone, o clique toca só na contagem. Depois, siga a grade.'}</Text>
          )}
          {entrada === 'tela' && (
            <View role="button" aria-label="Tocar" style={[estilos.peca, { minHeight: 96 }, SO_WEB]}
              onPointerDown={(e) => { e.preventDefault?.(); tocarNaTela(); }}>
              <Text style={estilos.nomePeca}>Toque aqui no tempo</Text>
              <Text style={estilos.tecla}>ou barra de espaço</Text>
            </View>
          )}
          {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}
        </>
      )}

      {resultado && <TicoDiz humor={resultado.nota >= 80 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>}
      {parado && (
        <Botao titulo={fase === 'fim' ? 'Tentar de novo' : 'Começar (4 cliques de contagem)'} onPress={comecar}
          variante={fase === 'fim' ? 'secundario' : 'primario'} />
      )}
    </View>
  );
}

/** Um compasso por vez, em meios tempos: "1 e 2 e 3 e 4 e". */
function Grade({ ex, compasso, passo, pecas }: {
  ex: Extract<Exercicio, { tipo: 'batida' | 'levada' }>; compasso: number; passo: number | null; pecas: PecaBateria[];
}) {
  const passos = Array.from({ length: PASSOS_POR_COMPASSO }, (_, i) => i);
  const tempoDe = (i: number) => (compasso * PASSOS_POR_COMPASSO + i) / 2;
  const linhas: { nome: string; marca: (i: number) => string | null }[] = ex.tipo === 'levada'
    ? [...pecas].reverse().map((p) => ({ nome: NOME_PECA[p], marca: (i) => (ex.golpes.some((g) => g.peca === p && g.tempo === tempoDe(i)) ? '●' : null) }))
    : [{ nome: 'Mão', marca: (i) => {
      const g = ex.golpes.find((x) => x.tempo === tempoDe(i));
      return g ? (g.sentido === 'cima' ? '↑' : '↓') : null;
    } }];
  return (
    <View style={estilos.grade}>
      {linhas.map((l) => (
        <View key={l.nome} style={estilos.linha}>
          <Text style={estilos.nomeLinha}>{l.nome}</Text>
          {passos.map((i) => (
            <View key={i} style={[estilos.celula, l.marca(i) !== null && estilos.cheia, i === passo && estilos.agora]}>
              <Text style={estilos.marca}>{l.marca(i) ?? ''}</Text>
            </View>
          ))}
        </View>
      ))}
      <View style={estilos.linha}>
        <Text style={estilos.nomeLinha} />
        {passos.map((i) => <Text key={i} style={estilos.contagem}>{i % 2 === 0 ? i / 2 + 1 : 'e'}</Text>)}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  placar: { alignItems: 'center', paddingVertical: 8 },
  grande: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  passo: { fontFamily: fontes.textoForte, color: cores.textoSuave },
  aviso: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
  grade: { gap: 4 },
  linha: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  nomeLinha: { width: 58, fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  celula: { flex: 1, height: 36, borderRadius: 8, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  cheia: { backgroundColor: cores.primariaClara },
  agora: { borderColor: cores.primaria },
  marca: { fontFamily: fontes.tituloForte, fontSize: 16, color: cores.primariaTexto },
  contagem: { flex: 1, textAlign: 'center', fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  pecas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  peca: { flexGrow: 1, flexBasis: 90, minHeight: 80, borderRadius: 16, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: 8 },
  nomePeca: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
  tecla: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
