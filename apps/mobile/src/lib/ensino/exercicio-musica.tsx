import { tr } from '@/lib/idioma';
import type { Exercicio, PecaBateria } from '@mgb/contratos';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { AcordeAndando } from './acorde-andando';
import { AvisoDoAtraso } from './ajuste-do-som';
import { BotaoAndamento, MapaAndando, NotasPorParte, useAndamento } from './andamento';
import { avaliarMusica, type Batido } from './avaliacao';
import { acordeAgora, acordesNoTempo } from './banda';
import { pecaDaTecla, pecaDoMidi } from './bateria';
import { BateriaDesenhada } from './bateria-desenhada';
import { medida, temDesenho } from './compasso';
import { porCompasso, toquesDosGolpes } from './desenho-do-tempo';
import { lerDuracoes } from './duracoes-guardadas';
import { Grade } from './exercicios-golpes';
import { mapaDaMusica } from './mapa';
import { MapaDeErros } from './mapa-de-erros';
import { useEscuta } from './microfone';
import { useMidi } from './midi';
import { luzesDosGolpes } from './modulo';
import { brilho, OuvinteAtaques, volume } from './ouvido';
import { tocarPeca } from './som';
import { ToquesNoTempo } from './toques-no-tempo';

type Musica = Extract<Exercicio, { tipo: 'musica' }>;
/** Como foi a última passada. `completa` é falso para quem parou no meio. */
export interface Passada { completa: boolean; partes: { nome: string; nota: number | null }[] }
type Resultado = ReturnType<typeof avaliarMusica>;

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
/** As notas de um mesmo acorde chegam pelo MIDI com poucos ms de diferença: contam como um toque. */
const MESMO_ACORDE = 60;
/** Como a pessoa tocou a última música: passar o repertório não pergunta de novo a cada uma. Vale enquanto o app está aberto. */
const ultimoJeito: { entrada: 'instrumento' | 'tela'; fone: 'sim' | 'nao' } = { entrada: 'instrumento', fone: 'nao' };

/** A música do começo ao fim, com o mapa andando na tela. A pessoa toca a própria cifra; o app confere o tempo. */
export function ExercicioMusica({ ex, aoTerminar, aoAparelho, aoPassar }: {
  ex: Musica; aoTerminar: (nota: number) => void; aoAparelho: (a: string) => void; aoPassar?: (p: Passada) => void;
}) {
  const bateria = ex.golpes.some((g) => g.peca);
  const desenho = temDesenho(ex);
  const m = medida(ex.compasso);
  const andamento = useAndamento(ex);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [entrada, setEntrada] = useState(ultimoJeito.entrada);
  const [fone, setFone] = useState(ultimoJeito.fone);
  const toques = useRef<Batido[]>([]);
  const { valendo } = andamento;
  const ataques = useRef(new OuvinteAtaques());

  const registrar = (b: Batido) => { if (valendo.current) toques.current.push(b); };
  const midi = useMidi((e) => {
    if (e.tipo !== 'toque') return;
    if (bateria) { const peca = pecaDoMidi(e.nota); if (peca) registrar({ t: e.t, peca }); return; }
    const ultimo = toques.current.at(-1);
    if (!ultimo || e.t - ultimo.t > MESMO_ACORDE) registrar({ t: e.t });
  }, bateria ? ['bateria'] : ['teclado', 'corda']);
  const peloMicrofone = !bateria && !midi.aparelho && entrada === 'instrumento';
  const naTela = !bateria && entrada === 'tela';
  const escuta = useEscuta(1024, (buf, _taxa, t) => {
    if (ataques.current.quadro(t, volume(buf), brilho(buf)) && peloMicrofone) registrar({ t });
  });

  const tocarNaTela = useRef((peca?: PecaBateria) => {
    if (valendo.current) toques.current.push({ t: performance.now(), peca });
    if (peca) tocarPeca(peca);
  });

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
    andamento.parar();
    midi.modulo?.parar();
    const golpes = ex.golpes.filter((g) => g.tempo < ate);
    if (golpes.length === 0) return;
    const inicio = andamento.inicio.current;
    const fim = inicio + (ate * 60_000) / ex.bpm;
    const r = avaliarMusica(ex.bpm, golpes, ex.partes.filter((p) => p.tempo < ate), inicio, toques.current.filter((x) => x.t < fim), peloMicrofone, ate < ex.tempos);
    setResultado(r);
    aoPassar?.({ completa: ate >= ex.tempos, partes: r.porParte });
    aoTerminar(r.nota);
  };

  const comecar = async () => {
    if (peloMicrofone && !(await escuta.ligar())) return;
    aoAparelho(peloMicrofone ? 'microfone' : midi.aparelho ? `midi:${midi.aparelho}` : 'tela');
    Object.assign(ultimoJeito, { entrada, fone });
    toques.current = [];
    setResultado(null);
    // Sem fone, o microfone ouviria os cliques como se fossem toques: depois da contagem, só a tela marca.
    andamento.comecar({ comClique: !peloMicrofone || fone === 'sim', aoFim: () => encerrar(ex.tempos) });
    midi.modulo?.tocar({ bpm: ex.bpm, compasso: ex.compasso, luzes: luzesDosGolpes(ex.golpes), inicio: andamento.inicio.current });
  };

  const { tocando } = andamento;
  const compasso = Math.floor((Math.max(0, andamento.tempo ?? 0) * m.passosPorTempo) / m.passosPorCompasso);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const acordes = useMemo(() => (bateria ? [] : acordesNoTempo(ex, id ? lerDuracoes(id) : {})), [bateria, ex, id]);
  const acorde = acordeAgora(acordes, andamento.tempo ?? 0);
  const levada = { ...ex, tipo: 'levada' as const, golpes: ex.golpes.flatMap(({ tempo, peca }) => (peca ? [{ tempo, peca }] : [])) };

  return (
    <View style={{ gap: 12 }}>
      <MapaAndando ex={ex} tempo={andamento.tempo} />
      {desenho && (
        <Grade ex={bateria ? levada : { ...ex, tipo: 'batida' }} compasso={compasso} passo={null} />
      )}

      {/* Antes do acorde: o desenho muda de altura, e o lugar de tocar não pode andar. */}
      {naTela && (
        <View role="button" aria-label={tr('Tocar')} style={[estilos.peca, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); tocarNaTela.current(); }}>
          <Text style={estilos.nomePeca}>{desenho ? tr('Toque aqui a batida') : tr('Toque aqui no tempo 1')}</Text>
        </View>
      )}
      {acorde && (
        <View style={{ gap: espaco.p }}>
          {tocando && <Text style={estilos.acorde}>{acorde.depois ? tr('{0} agora, depois {1}', acorde.agora, acorde.depois) : tr('{0} até o fim', acorde.agora)}</Text>}
          <AcordeAndando acorde={acorde.agora} tocando={tocando} valendo={tocando} />
          {!tocando && <Text style={estilos.legenda}>{tr('O app supõe onde cada acorde troca. Se errar, acerte em “Tocar com a banda de apoio”.')}</Text>}
        </View>
      )}

      {!tocando && !bateria && !midi.aparelho && (
        <Pilulas valor={entrada} aoEscolher={setEntrada} opcoes={[{ valor: 'instrumento', rotulo: tr('Com o instrumento') }, { valor: 'tela', rotulo: tr('Tocando na tela') }]} />
      )}
      {!tocando && peloMicrofone && (
        <>
          <Pilulas valor={fone} aoEscolher={setFone} opcoes={[{ valor: 'nao', rotulo: tr('Sem fone') }, { valor: 'sim', rotulo: tr('Estou de fone') }]} />
          <Text style={estilos.legenda}>{fone === 'sim' ? tr('Com fone, o clique toca até o fim.') : tr('Sem fone, o clique toca só na contagem. Depois, siga a tela.')}</Text>
        </>
      )}
      {!tocando && midi.aparelho && <Text style={estilos.legenda}>{tr('Ligado: {0}', midi.aparelho)}</Text>}
      {!tocando && bateria && !midi.aparelho && <Text style={estilos.legenda}>{tr('Ligue a bateria eletrônica no USB, toque nas peças da tela ou use as teclas.')}</Text>}
      {bateria && <BateriaDesenhada ex={levada} compasso={compasso} passo={null} aoTocar={tocarNaTela.current} comTeclas />}
      {!!escuta.erro && <Text style={estilos.erro}>{escuta.erro}</Text>}

      {resultado && (
        <>
          <NotasPorParte partes={resultado.porParte} vazia={tr('não tocou')} />
          <TicoDiz humor={resultado.nota >= 80 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>
          <ToquesNoTempo compassos toques={porCompasso(toquesDosGolpes(ex.golpes, resultado.desvios), m.passosPorCompasso / m.passosPorTempo)} />
          <MapaDeErros grupos={mapaDaMusica(ex, resultado)} />
        </>
      )}
      {!tocando && <AvisoDoAtraso nota={resultado?.nota} />}
      <BotaoAndamento andamento={andamento} deNovo={!!resultado} aoComecar={comecar} aoParar={encerrar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  acorde: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto, textAlign: 'center' },
  legenda: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave, textAlign: 'center' },
  peca: { minHeight: 80, borderRadius: 16, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: espaco.p },
  nomePeca: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
});
