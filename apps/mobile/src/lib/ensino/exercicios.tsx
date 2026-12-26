import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { cores, fontes } from '../tema';
import { Pilulas } from '../pilulas';
import { TicoDiz } from '../tico';
import { AvisoDoAtraso } from './ajuste-do-som';
import { atrasoDoSom } from './atraso-do-som';
import { ExercicioAfinar, ExercicioBraco } from './exercicios-cordas';
import { ExercicioGolpes } from './exercicios-golpes';
import { ExercicioMusica, type Passada } from './exercicio-musica';
import { ExercicioMusicaCanto } from './exercicio-musica-canto';
import { dedosDasNotas, fraseDaMao } from './dedos-das-notas';
import { dedosNasTeclas, fraseDosDedos } from './dedos-do-acorde';
import { Medidor } from './medidor';
import { avaliarCanto, avaliarRitmo, avaliarSequencia, centsDaNota, nomeNota, type Toque } from './avaliacao';
import { FIRMAR, roteiroCanto, type Roteiro } from './canto';
import type { LeituraDoCanto } from './desenho-do-canto';
import { useMicrofone } from './microfone';
import { mapaDaSequencia, mapaDeCanto, mapaDeRitmo } from './mapa';
import { MapaDeErros } from './mapa-de-erros';
import { useMidi } from './midi';
import { oQueVem } from './o-que-vem';
import { luzesDosAcordes } from './modulo';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { audio, clique, tocarNota } from './som';
import { escolherVozAguda, vozAguda } from './voz';
import { type VozCantada, VozNaAula } from './voz-na-aula';
import { Tecladinho } from './tecladinho';
import { ToquesNoTempo } from './toques-no-tempo';
import { VerPartitura } from './ver-partitura';

type AoTerminar = (nota: number) => void;
/** Quais notas ou acordes saíram com erro, na ordem. Vem antes da nota. */
type AoErrar = (erros: boolean[]) => void;

/** Escolhe o exercício pelo tipo. `aoTerminar` recebe a nota de 0 a 100. */
export function ExercicioNaTela({ ex, aoTerminar, aoAparelho, aoPassar, aoErrar, nome, comProximo }: {
  ex: Exercicio; aoTerminar: AoTerminar; aoAparelho: (a: string) => void; aoPassar?: (p: Passada) => void; aoErrar?: AoErrar;
  /** Nome da nota nos exercícios de braço e de teclado, quando o tom pede outro: Sol# em vez de Lá♭. Precisa ser sempre a mesma função. */
  nome?: (nota: number) => string;
  /** Diz o que vem depois, para a mão se preparar. Só onde isso não entrega a resposta. */
  comProximo?: boolean;
}) {
  if (ex.tipo === 'cantar') return <ExercicioCanto ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoErrar={aoErrar} />;
  if (ex.tipo === 'ritmo') return <ExercicioRitmo ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} />;
  if (ex.tipo === 'afinar') return <ExercicioAfinar ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} />;
  if (ex.tipo === 'cordas' || ex.tipo === 'cifras') return <ExercicioBraco ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoErrar={aoErrar} nome={nome} comProximo={comProximo} />;
  if (ex.tipo === 'musica') return <ExercicioMusica ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoPassar={aoPassar} />;
  if (ex.tipo === 'musica-canto') return <ExercicioMusicaCanto ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoPassar={aoPassar} />;
  if (ex.tipo === 'batida' || ex.tipo === 'levada' || ex.tipo === 'acompanhar') return <ExercicioGolpes ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} />;
  return <ExercicioTeclado ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoErrar={aoErrar} nome={nome} comProximo={comProximo} />;
}

function AvisoMidi({ aparelho, suportado }: { aparelho: string | null; suportado: boolean }) {
  return (
    <Text style={estilos.aparelho}>
      {aparelho ? tr('Teclado ligado: {0}', aparelho) : suportado
        ? tr('Ligue o teclado no USB para tocar nele, ou use o teclado da tela.')
        : tr('{0} Dá para treinar no teclado da tela.', Platform.OS === 'web' ? tr('Este navegador não lê teclado MIDI (use Chrome ou Edge).') : tr('O app do celular ainda não lê teclado MIDI.'))}
    </Text>
  );
}

// ---------- Notas, acordes e progressões ----------

function ExercicioTeclado({ ex, aoTerminar, aoAparelho, aoErrar, nome = nomeNota, comProximo }: {
  ex: Extract<Exercicio, { tipo: 'notas' | 'acorde' | 'progressao' }>; aoTerminar: AoTerminar; aoAparelho: (a: string) => void; aoErrar?: AoErrar; nome?: (nota: number) => string; comProximo?: boolean;
}) {
  const [toques, setToques] = useState<Toque[]>([]);
  const registrar = (t: Toque) => setToques((v) => [...v, t]);
  const midi = useMidi(registrar);
  const estado = useMemo(() => avaliarSequencia(ex, toques, nome), [ex, toques, nome]);
  const todas = ex.tipo === 'progressao' ? ex.acordes.flatMap((a) => a.notas) : 'notas' in ex ? ex.notas : [];
  const avisou = useRef(false);

  useEffect(() => { midi.modulo?.acender(estado.terminou ? [] : estado.alvo); }, [midi.modulo, estado]);
  useEffect(() => { if (midi.aparelho) aoAparelho(`midi:${midi.aparelho}`); }, [midi.aparelho, aoAparelho]);
  useEffect(() => {
    if (estado.terminou && !avisou.current) { avisou.current = true; aoErrar?.(Array.from({ length: estado.total }, (_, i) => !!estado.tropecos[i])); aoTerminar(estado.nota); }
  }, [estado, aoTerminar, aoErrar]);

  const passoAtual = ex.tipo === 'progressao' && !estado.terminou ? ex.acordes[estado.passo]?.nome : ex.tipo === 'acorde' ? ex.nome : null;
  const acorde = estado.terminou ? null : ex.tipo === 'progressao' ? ex.acordes[estado.passo] : ex.tipo === 'acorde' ? ex : null;
  const dedos = acorde && fraseDosDedos(acorde.notas);
  const naMao = ex.tipo === 'notas' ? dedosDasNotas(ex.notas) : null;
  const dedosDaVez = acorde ? dedosNasTeclas(acorde.notas) : naMao?.dedos;
  const depois = comProximo && oQueVem(ex, estado.passo, nome);
  /** O teclado de verdade já soa sozinho; o da tela, só se o app tocar. */
  const naTela = (nota: number) => { tocarNota(nota, 0.6); registrar({ tipo: 'toque', nota, t: performance.now(), tela: true }); };
  const soltar = (nota: number) => registrar({ tipo: 'solta', nota, t: performance.now(), tela: true });

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{passoAtual ?? (estado.terminou ? '✓' : nome(estado.alvo[0] ?? 60))}</Text>
        <Text style={estilos.passo}>{tr('{0} de {1}', Math.min(estado.passo + (estado.terminou ? 0 : 1), estado.total), estado.total)}</Text>
        {depois && <Text style={estilos.passo}>{depois}</Text>}
      </View>
      {ex.tipo === 'notas' && <VerPartitura notas={ex.notas} vez={estado.terminou ? ex.notas.length : estado.passo} />}
      <Teclado3D notas={todas} pose={{ ...poseNoTeclado(acorde ? acorde.notas : todas, dedosDaVez, { mao: naMao?.mao, agora: estado.terminou ? [] : estado.alvo }), certas: estado.acertadas, errada: estado.errada }}
        nome={nome} aoTocar={(n) => { naTela(n); soltar(n); }}>
        <Tecladinho notas={todas} alvo={estado.alvo} acertadas={estado.acertadas} errada={estado.errada} nome={nome} dedos={dedosDaVez} aoTocar={naTela} aoSoltar={soltar} />
      </Teclado3D>
      {dedos && <Texto suave>{tr('{0}. O 1 é o polegar.', dedos)}</Texto>}
      {naMao && !estado.terminou && <Texto suave>{fraseDaMao(naMao)}</Texto>}
      {ex.tipo !== 'notas' && !midi.aparelho && <Text style={estilos.aparelho}>{tr('No teclado da tela, toque as notas do acorde uma de cada vez.')}</Text>}
      <AvisoMidi aparelho={midi.aparelho} suportado={midi.suportado} />
      <View accessibilityLiveRegion="polite">{!!estado.retorno && !estado.terminou && <Texto suave>{estado.retorno}</Texto>}</View>
      {!estado.terminou && <Botao secundario titulo={tr('Escutar como soa')} onPress={() => { estado.alvo.forEach((nota) => tocarNota(nota, 1.2)); }} />}
      {estado.terminou && <MapaDeErros grupos={mapaDaSequencia(ex, estado, nome)} />}
      {estado.terminou && <Botao secundario titulo={tr('Fazer de novo')} onPress={() => { avisou.current = false; setToques([]); }} />}
    </View>
  );
}

// ---------- Ritmo ----------

function ExercicioRitmo({ ex, aoTerminar, aoAparelho }: { ex: Extract<Exercicio, { tipo: 'ritmo' }>; aoTerminar: AoTerminar; aoAparelho: (a: string) => void }) {
  const [fase, setFase] = useState<'parado' | 'contando' | 'tocando' | 'fim'>('parado');
  const [batida, setBatida] = useState(0);
  const [resultado, setResultado] = useState<ReturnType<typeof avaliarRitmo> | null>(null);
  const toques = useRef<Toque[]>([]);
  const inicio = useRef(0);
  const registrar = (t: Toque) => { if (fase === 'tocando' || fase === 'contando') toques.current.push(t); };
  const midi = useMidi((t) => registrar(t));
  const intervalo = 60_000 / ex.bpm;
  useEffect(() => { if (midi.aparelho) aoAparelho(`midi:${midi.aparelho}`); }, [midi.aparelho, aoAparelho]);

  const comecar = () => {
    const ctx = audio();
    toques.current = [];
    setResultado(null);
    setBatida(-3);
    const contagem = 4;
    const agoraMs = performance.now();
    const agoraCtx = ctx?.currentTime ?? 0;
    const primeiro = 0.6; // segundos até o primeiro clique
    for (let i = 0; i < contagem + ex.batidas; i++) clique(agoraCtx + primeiro + (i * intervalo) / 1000, i % 4 === 0);
    // Quando a pessoa ouve, e não quando o app manda tocar.
    const ouvido = primeiro * 1000 + atrasoDoSom();
    inicio.current = agoraMs + ouvido + contagem * intervalo;
    midi.modulo?.tocar({ bpm: ex.bpm, inicio: inicio.current,
      luzes: luzesDosAcordes(Array.from({ length: ex.batidas }, (_, tempo) => ({ notas: [ex.nota], tempo })), ex.batidas) });
    setFase('contando');
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < contagem + ex.batidas; i++) {
      timers.push(setTimeout(() => { setBatida(i - contagem + 1); if (i === contagem) setFase('tocando'); },
        ouvido + i * intervalo));
    }
    timers.push(setTimeout(() => {
      midi.modulo?.parar();
      const r = avaliarRitmo(ex.bpm, ex.batidas, inicio.current, toques.current, ex.nota);
      setResultado(r);
      setFase('fim');
      aoTerminar(r.nota);
    }, ouvido + (contagem + ex.batidas) * intervalo + 300));
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{fase === 'contando' ? `${batida + 4}…` : fase === 'tocando' ? String(batida) : `${ex.bpm}`}</Text>
        <Text style={estilos.passo}>{fase === 'parado' ? tr('batidas por minuto') : fase === 'contando' ? tr('prepare') : fase === 'tocando' ? tr('de {0}', ex.batidas) : tr('pronto')}</Text>
      </View>
      <Tecladinho notas={[ex.nota]} alvo={[ex.nota]} acertadas={[]} errada={null}
        aoTocar={(n) => { registrar({ tipo: 'toque', nota: n, t: performance.now() }); tocarNota(n, 0.3); }} aoSoltar={() => {}} />
      <AvisoMidi aparelho={midi.aparelho} suportado={midi.suportado} />
      {resultado && <TicoDiz humor={resultado.nota >= 80 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>}
      {resultado && <ToquesNoTempo toques={resultado.desvios.map((desvio, tempo) => ({ tempo, desvio }))} />}
      {resultado && <MapaDeErros grupos={mapaDeRitmo(resultado.desvios)} />}
      {(fase === 'parado' || fase === 'fim') && <AvisoDoAtraso nota={resultado?.nota} />}
      {(fase === 'parado' || fase === 'fim') && (
        <Botao titulo={fase === 'fim' ? tr('Tentar de novo') : tr('Começar (4 cliques antes)')} onPress={comecar}
          variante={fase === 'fim' ? 'secundario' : 'primario'} />
      )}
    </View>
  );
}

// ---------- Canto ----------

export function ExercicioCanto({ ex, outras, pelosNumeros, alturaReal = false, aoTerminar, aoAparelho, aoErrar }: {
  ex: Extract<Exercicio, { tipo: 'cantar' }>;
  /** Notas das outras vozes em cada passo, para cantar junto. */
  outras?: number[][];
  /** Cantar pelo número: soa só o acorde da `casa`, e a tela mostra `numeros` no lugar dos nomes das notas. */
  pelosNumeros?: { casa: number[]; numeros: number[] };
  /** As notas já estão na altura da voz da pessoa: não pergunta se ela é grave ou aguda. */
  alturaReal?: boolean;
  aoTerminar: AoTerminar; aoAparelho: (a: string) => void; aoErrar?: AoErrar;
}) {
  const mic = useMicrofone();
  const [fase, setFase] = useState<'parado' | 'ouvindo' | 'cantando' | 'fim'>('parado');
  const [indice, setIndice] = useState(0);
  const [aguda, setAguda] = useState(vozAguda);
  const [resultado, setResultado] = useState<ReturnType<typeof avaliarCanto> | null>(null);
  const [voz, setVoz] = useState<VozCantada | null>(null);
  const amostras = useRef<LeituraDoCanto[][]>([]);
  const rodada = useRef<{ inicio: number; roteiro: Roteiro } | null>(null);
  const cancelar = useRef<(() => void)[]>([]);

  useEffect(() => {
    mic.ouvir((f) => {
      if (f === null || !rodada.current) return;
      const t = (performance.now() - rodada.current.inicio) / 1000;
      const janela = rodada.current.roteiro.janelas.find((j) => t >= j.de && t < j.ate);
      if (janela) amostras.current[janela.indice]!.push({ t, cents: centsDaNota(f, ex.notas[janela.indice]!) });
    });
    return () => mic.ouvir(null);
  }, [mic.ouvir, ex]);
  useEffect(() => () => cancelar.current.forEach((f) => f()), []);

  const comecar = async () => {
    if (!mic.ligado && !(await mic.ligar())) return;
    aoAparelho('microfone');
    const roteiro = roteiroCanto(ex, aguda && !alturaReal ? 12 : 0, outras, pelosNumeros?.casa);
    const agora = audio()?.currentTime ?? 0;
    amostras.current = ex.notas.map(() => []);
    rodada.current = { inicio: performance.now(), roteiro };
    setResultado(null);
    setIndice(0);
    setFase('ouvindo');
    const em = (s: number, f: () => void) => { const id = setTimeout(f, s * 1000); return () => clearTimeout(id); };
    cancelar.current = [
      ...roteiro.sons.map((s) => tocarNota(s.nota, s.dura, agora + s.em, s.volume)),
      ...roteiro.janelas.flatMap((j, i) => {
        const proxima = roteiro.janelas[i + 1];
        return [
          em(j.de - FIRMAR, () => { setIndice(j.indice); setFase('cantando'); }),
          // Entre as notas, volta a escutar só quando há mesmo uma pausa.
          ...(proxima && proxima.de - FIRMAR > j.ate ? [em(j.ate, () => { setIndice(proxima.indice); setFase('ouvindo'); })] : []),
        ];
      }),
      em(roteiro.fim, () => {
        rodada.current = null;
        const r = avaliarCanto(amostras.current.map((a) => a.map((l) => l.cents)), ex.toleranciaCents, ex.melodia?.map((m, i) => (m - ex.notas[i]!) * 100));
        setResultado(r);
        setVoz({ janelas: roteiro.janelas, leituras: amostras.current });
        setFase('fim');
        aoErrar?.(mapaDeCanto(ex.notas, r)[0]!.pontos.map((p) => p.estado !== 'certo'));
        aoTerminar(r.nota);
      }),
    ];
  };

  const alvo = ex.notas[indice]!;
  const cents = fase === 'cantando' && mic.frequencia ? centsDaNota(mic.frequencia, alvo) : null;
  const melodia = ex.melodia?.[indice];
  const parado = fase === 'parado' || fase === 'fim';

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        {pelosNumeros ? (
          <View style={estilos.numeros} accessible accessibilityLabel={tr('Números: {0}', pelosNumeros.numeros.join(', '))}>
            {pelosNumeros.numeros.map((n, i) => (
              <Text key={i} style={[estilos.numero, fase === 'cantando' && i === indice && estilos.numeroDaVez]}>{n}</Text>
            ))}
          </View>
        ) : <Text style={estilos.grande}>{fase === 'ouvindo' && ex.referencia === 'frase' ? '♪' : nomeNota(alvo)}</Text>}
        <Text style={estilos.passo}>
          {fase === 'ouvindo' ? (pelosNumeros ? tr('ouça a casa e imagine a primeira nota') : ex.referencia === 'nenhuma' ? tr('ouça {0} e ache a sua nota', outras ? tr('as outras vozes') : tr('a melodia')) : tr('escute'))
            : fase === 'cantando' ? tr('cante agora') : ex.notas.length === 1 ? tr('1 nota') : tr('{0} notas', ex.notas.length)}
        </Text>
        {melodia !== undefined && <Text style={estilos.passo}>{tr('Melodia: {0}', nomeNota(melodia))}</Text>}
      </View>
      <Medidor cents={cents} tolerancia={ex.toleranciaCents} />
      {(ex.melodia || outras) && parado && <Texto>{tr('Use fone de ouvido: sem ele, o microfone escuta {0} junto com você.', outras ? tr('as outras vozes') : tr('a melodia'))}</Texto>}
      {!!mic.erro && <Text style={estilos.erro}>{mic.erro}</Text>}
      {resultado && <TicoDiz humor={resultado.nota >= 70 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>}
      {resultado && voz && <VozNaAula notas={ex.notas} nomes={pelosNumeros ? pelosNumeros.numeros.map(String) : ex.notas.map(nomeNota)} voz={voz} tolerancia={ex.toleranciaCents} />}
      {resultado && <MapaDeErros grupos={mapaDeCanto(ex.notas, resultado, pelosNumeros?.numeros)} />}
      {parado && (
        <>
          {!alturaReal && (
            <Pilulas opcoes={[{ valor: 'grave', rotulo: tr('Voz grave') }, { valor: 'aguda', rotulo: tr('Voz aguda') }]} valor={aguda ? 'aguda' : 'grave'}
              aoEscolher={(v) => { escolherVozAguda(v === 'aguda'); setAguda(v === 'aguda'); }} />
          )}
          <Botao titulo={fase === 'fim' ? tr('Cantar de novo') : pelosNumeros ? tr('Ouvir a casa e cantar') : tr('Ouvir e cantar')} onPress={comecar} variante={fase === 'fim' ? 'secundario' : 'primario'} />
        </>
      )}
      <Text style={estilos.aparelho}>{tr('O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  placar: { alignItems: 'center', paddingVertical: 8 },
  grande: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  numeros: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  numero: { fontFamily: fontes.tituloForte, fontSize: 40, lineHeight: 52, minWidth: 48, textAlign: 'center', borderRadius: 12, overflow: 'hidden', color: cores.primariaTexto },
  numeroDaVez: { backgroundColor: cores.primaria, color: cores.sobrePrimaria },
  passo: { fontFamily: fontes.textoForte, color: cores.textoSuave },
  aparelho: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
});
