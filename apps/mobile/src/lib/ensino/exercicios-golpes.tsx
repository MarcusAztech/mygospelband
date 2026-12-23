import { type Exercicio, PecaBateria } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Pilulas } from '../pilulas';
import { cores, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { AvisoDoAtraso } from './ajuste-do-som';
import { atrasoDoSom } from './atraso-do-som';
import { avaliarAcompanhamento, avaliarGolpes, type Batido } from './avaliacao';
import { NOME_PECA, pecaDaTecla, pecaDoMidi, TECLAS } from './bateria';
import { sonsDoExemplo } from './batidas';
import { medidaDoExercicio } from './compasso';
import { compassoSeguinte } from './compassos-do-exercicio';
import { dedosNasTeclas, NUMERO_NA_TECLA } from './dedos-do-acorde';
import type { ToqueNoTempo } from './desenho-do-tempo';
import { type Grupo, mapaDeAcordes, mapaDeGolpes } from './mapa';
import { marcasDaLevada } from './maos-da-levada';
import { MapaDeErros } from './mapa-de-erros';
import { useEscuta } from './microfone';
import { MESMA_BATIDA_MS } from './cordas-modulo';
import { useMidi } from './midi';
import { ToquesNoTempo } from './toques-no-tempo';
import { luzesDosAcordes, luzesDosGolpes } from './modulo';
import { brilho, OuvinteAtaques, volume } from './ouvido';
import { audio, clique, tocarNota, tocarPeca } from './som';
import { Tecladinho } from './tecladinho';
import { ANTES_DA_BATIDA, tocarBatida } from './tocar-batida';

/*
 * Tocar no tempo: a batida das cordas (microfone ou toque na tela), a levada da bateria
 * (bateria eletrônica por MIDI, peças da tela ou teclas do computador) e os acordes do teclado (MIDI ou tela).
 */

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;

type Fase = 'parado' | 'exemplo' | 'contando' | 'tocando' | 'fim';
type Entrada = 'instrumento' | 'tela';
type NoTempo = Extract<Exercicio, { tipo: 'batida' | 'levada' | 'acompanhar' }>;

/** Como a pessoa tocou no último exercício: o seguinte já abre assim, até fechar o app. */
const jeito: { entrada: Entrada; fone: 'sim' | 'nao' } = { entrada: 'instrumento', fone: 'nao' };

export function ExercicioGolpes({ ex, aoTerminar, aoAparelho }: {
  ex: NoTempo; aoTerminar: (nota: number) => void; aoAparelho: (a: string) => void;
}) {
  const bateria = ex.tipo === 'levada';
  const teclado = ex.tipo === 'acompanhar';
  const m = medidaDoExercicio(ex);
  const [fase, setFase] = useState<Fase>('parado');
  /** Passo atual da grade; negativo durante a contagem. */
  const [passo, setPasso] = useState(0);
  const [resultado, setResultado] = useState<{ nota: number; retorno: string; mapa: Grupo[]; toques: ToqueNoTempo[] } | null>(null);
  const [entrada, setEntrada] = useState<Entrada>(jeito.entrada);
  const [fone, setFone] = useState<'sim' | 'nao'>(jeito.fone);
  const batidos = useRef<(Batido & { nota?: number; solta?: boolean })[]>([]);
  const valendo = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ataques = useRef(new OuvinteAtaques());
  const ultimaCorda = useRef(-Infinity);
  const calar = useRef<(() => void) | null>(null);
  const [semSom, setSemSom] = useState(false);

  const registrar = (b: Batido & { nota?: number; solta?: boolean }) => { if (valendo.current) batidos.current.push(b); };

  const midi = useMidi((e) => {
    if (teclado) registrar({ t: e.t, nota: e.nota, solta: e.tipo === 'solta' });
    if (e.tipo !== 'toque') return;
    if (e.corda) {
      if (entrada === 'instrumento' && e.t - ultimaCorda.current > MESMA_BATIDA_MS) registrar({ t: e.t });
      ultimaCorda.current = e.t;
      return;
    }
    if (!bateria) return;
    const peca = pecaDoMidi(e.nota);
    if (peca) registrar({ t: e.t, peca });
  }, [bateria ? 'bateria' : teclado ? 'teclado' : 'corda']);
  const peloMicrofone = !bateria && !teclado && !midi.captador && entrada === 'instrumento';
  const escuta = useEscuta(1024, (buf, _taxa, t) => {
    if (ataques.current.quadro(t, volume(buf), brilho(buf)) && peloMicrofone) registrar({ t });
  });

  const tocarNaTela = (peca?: PecaBateria) => {
    registrar({ t: performance.now(), peca });
    if (peca) tocarPeca(peca);
    if (teclado) acordeEm(ex.acordes, passo / m.passosPorTempo).notas.forEach((n) => tocarNota(n, 0.8));
  };
  const naTela = useRef(tocarNaTela);
  naTela.current = tocarNaTela;

  useEffect(() => { const a = bateria || teclado ? midi.aparelho : midi.captador; if (a) aoAparelho(`midi:${a}`); }, [midi.aparelho, midi.captador, bateria, teclado, aoAparelho]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); calar.current?.(); }, []);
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

  const pararExemplo = () => {
    calar.current?.();
    calar.current = null;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setFase(resultado ? 'fim' : 'parado');
  };
  /** Toca o que está escrito, com a grade andando junto. Nada do que a pessoa tocar aqui vale nota. */
  const ouvirComoE = () => {
    calar.current = tocarBatida(sonsDoExemplo(ex), pararExemplo);
    setSemSom(!calar.current);
    if (!calar.current) return;
    setPasso(0);
    setFase('exemplo');
    const porPasso = 60_000 / ex.bpm / m.passosPorTempo;
    const comeco = ANTES_DA_BATIDA * 1000 + atrasoDoSom();
    timers.current = Array.from({ length: Math.round(ex.tempos * m.passosPorTempo) }, (_, i) => setTimeout(() => setPasso(i), comeco + i * porPasso));
  };

  const comecar = async () => {
    if (peloMicrofone && !(await escuta.ligar())) return;
    if (peloMicrofone) aoAparelho('microfone');
    else if (!bateria && !teclado) aoAparelho(entrada === 'instrumento' ? `midi:${midi.captador}` : 'tela');
    else if (!midi.aparelho) aoAparelho('tela');
    const ctx = audio();
    batidos.current = [];
    setResultado(null);
    const intervalo = 60_000 / ex.bpm;
    const antes = 600;
    const porPasso = intervalo / m.passosPorTempo;
    const contagem = m.passosDaContagem;
    const passos = Math.round(ex.tempos * m.passosPorTempo);
    const inicio = performance.now() + atrasoDoSom() + antes + contagem * porPasso;
    // Sem fone, o microfone ouviria os cliques como se fossem golpes: depois da contagem, só a grade marca.
    const comClique = !peloMicrofone || fone === 'sim';
    for (let i = -contagem; i < (comClique ? passos : 0); i++) {
      const som = m.clique(i);
      if (som) clique((ctx?.currentTime ?? 0) + (antes + (i + contagem) * porPasso) / 1000, som === 'forte');
    }
    midi.modulo?.tocar({ bpm: ex.bpm, compasso: ex.compasso, inicio,
      luzes: ex.tipo === 'acompanhar' ? luzesDosAcordes(ex.acordes, ex.tempos) : ex.tipo === 'levada' ? luzesDosGolpes(ex.golpes) : [] });
    setPasso(-contagem);
    setFase('contando');
    valendo.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    for (let i = -contagem; i < passos; i++) {
      timers.current.push(setTimeout(() => { setPasso(i); if (i === 0) setFase('tocando'); }, inicio - performance.now() + i * porPasso));
    }
    timers.current.push(setTimeout(() => {
      valendo.current = false;
      midi.modulo?.parar();
      // O que veio depois do último tempo (deixar soar, soltar a mão) não conta.
      const fim = inicio + ex.tempos * intervalo - porPasso / 2 + (peloMicrofone ? 120 : 0);
      const valem = batidos.current.filter((b) => b.t < fim);
      const avaliar = () => {
        if (ex.tipo === 'acompanhar') {
          const a = avaliarAcompanhamento(ex.bpm, ex.acordes, inicio, valem);
          return { ...a, mapa: mapaDeAcordes(ex.acordes, a.porAcorde), toques: ex.acordes.map(({ tempo }, i) => ({ tempo, desvio: a.porAcorde[i]!.desvio })) };
        }
        const g = avaliarGolpes(ex.bpm, ex.golpes, inicio, valem, peloMicrofone);
        return { ...g, mapa: mapaDeGolpes(ex, g.desvios), toques: ex.golpes.map(({ tempo }, i) => ({ tempo, desvio: g.desvios[i] ?? null })) };
      };
      const r = avaliar();
      setResultado(r);
      setFase('fim');
      aoTerminar(r.nota);
    }, inicio - performance.now() + ex.tempos * intervalo + 300));
  };

  const parado = fase === 'parado' || fase === 'fim';
  const andando = fase === 'tocando' || fase === 'exemplo';
  const compasso = andando ? Math.floor(passo / m.passosPorCompasso) : 0;
  const compassos = Math.ceil((ex.tempos * m.passosPorTempo) / m.passosPorCompasso);
  const pecas = pecasDe(ex);
  const seguinte = ex.tipo === 'acompanhar' ? null : compassoSeguinte(ex, compasso);

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.placar}>
        <Text style={estilos.grande}>{fase === 'contando' || andando ? m.numero(passo) : ex.bpm}</Text>
        <Text style={estilos.passo}>{fase === 'contando' ? 'prepare' : fase === 'exemplo' ? `só ouça · compasso ${compasso + 1} de ${compassos}` : fase === 'tocando' ? `compasso ${compasso + 1} de ${compassos}` : `batidas por minuto · ${ex.compasso ?? '4/4'} · ${compassos} compasso${compassos > 1 ? 's' : ''}`}</Text>
      </View>
      <Grade ex={ex} compasso={compasso} passo={andando ? passo % m.passosPorCompasso : null} />
      {seguinte && (
        // Guarda o lugar também no último compasso: as peças da tela não podem descer nem subir.
        <View style={{ gap: 4, opacity: seguinte.compasso === null ? 0 : 1 }} aria-hidden={seguinte.compasso === null}>
          <Text style={[estilos.passo, seguinte.muda && { color: cores.primariaTexto }]}>{seguinte.muda ? 'O próximo compasso muda:' : 'O próximo compasso é igual:'}</Text>
          <Grade ex={ex} compasso={seguinte.compasso ?? compasso} passo={null} resumida />
        </View>
      )}
      {teclado && fase !== 'fim' && (() => {
        // O próximo acorde aparece antes, para a mão se preparar.
        const tempo = andando ? passo / m.passosPorTempo : 0;
        const atual = acordeEm(ex.acordes, tempo);
        const proximo = ex.acordes.find((a) => a.tempo > tempo + 0.01 && a.nome !== atual.nome);
        return <Text style={estilos.passo}>{proximo ? `${atual.nome} agora, depois ${proximo.nome}` : `${atual.nome} até o fim`}</Text>;
      })()}
      {teclado && (() => {
        const atual = acordeEm(ex.acordes, andando ? passo / m.passosPorTempo : 0);
        return <Tecladinho notas={ex.acordes.flatMap((a) => a.notas)} alvo={atual.notas} acertadas={[]} errada={null} dedos={dedosNasTeclas(atual.notas)}
          aoTocar={(nota) => { registrar({ t: performance.now(), nota }); tocarNota(nota, 0.8); }} aoSoltar={(nota) => registrar({ t: performance.now(), nota, solta: true })} />;
      })()}
      {teclado && ex.acordes.some((a) => dedosNasTeclas(a.notas)) && <Text style={estilos.passo}>{NUMERO_NA_TECLA}</Text>}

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
          {parado && <Pilulas valor={entrada} aoEscolher={(e) => { jeito.entrada = e; setEntrada(e); }} opcoes={[{ valor: 'instrumento', rotulo: teclado ? 'Com o teclado' : 'Com o instrumento' }, { valor: 'tela', rotulo: 'Tocando na tela' }]} />}
          {parado && peloMicrofone && (
            <Pilulas valor={fone} aoEscolher={(f) => { jeito.fone = f; setFone(f); }} opcoes={[{ valor: 'nao', rotulo: 'Sem fone' }, { valor: 'sim', rotulo: 'Estou de fone' }]} />
          )}
          {teclado && entrada === 'instrumento' && (
            <Text style={estilos.aviso}>{midi.aparelho ? `Teclado ligado: ${midi.aparelho}` : 'Ligue o teclado no USB. Sem teclado, escolha “Tocando na tela” para treinar só o tempo das trocas.'}</Text>
          )}
          {!teclado && entrada === 'instrumento' && midi.captador && <Text style={estilos.aviso}>{`Ouvindo as cordas por: ${midi.captador}`}</Text>}
          {peloMicrofone && (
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
      {resultado && <ToquesNoTempo toques={resultado.toques} />}
      {resultado && <MapaDeErros grupos={resultado.mapa} />}
      {parado && <AvisoDoAtraso nota={resultado?.nota} />}
      {parado && (
        <Botao titulo={fase === 'fim' ? 'Tentar de novo' : `Começar (${m.cliquesDaContagem} cliques antes)`} onPress={comecar}
          variante={fase === 'fim' ? 'secundario' : 'primario'} />
      )}
      {parado && <Botao secundario titulo="Ouvir como é" onPress={ouvirComoE} />}
      {fase === 'exemplo' && <Botao secundario titulo="Parar" onPress={pararExemplo} />}
      {semSom && <Text style={estilos.erro}>Este aparelho não conseguiu tocar o som.</Text>}
    </View>
  );
}

/** O acorde que está valendo num tempo (antes do primeiro, o primeiro). */
const acordeEm = <T extends { tempo: number }>(acordes: T[], tempo: number): T =>
  acordes.findLast((a) => a.tempo <= tempo + 0.01) ?? acordes[0]!;

const pecasDe = (ex: NoTempo) => (ex.tipo === 'levada' ? PecaBateria.options.filter((p) => ex.golpes.some((g) => g.peca === p)) : []);

/** Um compasso por vez: "1 e 2 e 3 e 4 e" no 4/4, de 1 a 6 no 6/8, e assim por diante. */
export function Grade({ ex, compasso, passo, resumida }: { ex: NoTempo; compasso: number; passo: number | null; /** Mais baixa e sem a legenda das mãos, para o compasso que ainda vem. */ resumida?: boolean }) {
  const m = medidaDoExercicio(ex);
  const passos = m.rotulos.map((_, i) => i);
  // Terços de tempo não são exatos em ponto flutuante: compara pelo passo mais perto.
  const cai = (tempo: number, i: number) => Math.round(tempo * m.passosPorTempo) === compasso * m.passosPorCompasso + i;
  const maos = ex.tipo === 'levada' ? marcasDaLevada(ex.golpes) : null;
  const linhas: { nome: string; marca: (i: number) => string | null }[] = ex.tipo === 'levada'
    ? pecasDe(ex).reverse().map((p) => ({ nome: NOME_PECA[p], marca: (i) => maos?.marcas[ex.golpes.findIndex((g) => g.peca === p && cai(g.tempo, i))] ?? null }))
    : ex.tipo === 'acompanhar' ? [{ nome: 'Acorde', marca: (i) => {
      // Com doze células por compasso o nome não cabe; ele aparece logo abaixo da grade.
      const a = ex.acordes.find((x) => cai(x.tempo, i));
      return a ? (passos.length > 8 ? '●' : a.nome) : null;
    } }]
    : [{ nome: 'Mão', marca: (i) => {
      const g = ex.golpes.find((x) => cai(x.tempo, i));
      return g ? (g.sentido === 'cima' ? '↑' : '↓') : null;
    } }];
  const fina = passos.length > 12;
  return (
    <View style={[estilos.grade, fina && { gap: 6 }, resumida && { gap: 2 }]}>
      {linhas.map((l) => (
        <View key={l.nome} style={[estilos.linha, fina && estilos.linhaFina]}>
          <Text style={[estilos.nomeLinha, fina && estilos.nomeFino]}>{l.nome}</Text>
          {passos.map((i) => (
            <View key={i} style={[estilos.celula, l.marca(i) !== null && estilos.cheia, i === passo && estilos.agora, fina && estilos.celulaFina, fina && i % m.passosPorTempo === 0 && i > 0 && estilos.outroTempo, resumida && estilos.celulaBaixa]}>
              <Text style={[estilos.marca, fina && estilos.marcaFina]}>{l.marca(i) ?? ''}</Text>
            </View>
          ))}
        </View>
      ))}
      <View style={[estilos.linha, fina && estilos.linhaFina]}>
        <Text style={[estilos.nomeLinha, fina && estilos.nomeFino]} />
        {passos.map((i) => <Text key={i} style={[estilos.contagem, fina && estilos.contagemFina, fina && i % m.passosPorTempo === 0 && i > 0 && estilos.outroTempo]}>{m.rotulos[i]}</Text>)}
      </View>
      {!resumida && !!maos?.legenda && <Text style={estilos.aviso}>{maos.legenda}</Text>}
    </View>
  );
}

const estilos = StyleSheet.create({
  placar: { alignItems: 'center', paddingVertical: 8 },
  grande: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
  passo: { fontFamily: fontes.textoForte, color: cores.textoSuave, textAlign: 'center' },
  aviso: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
  grade: { gap: 4 },
  linha: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  nomeLinha: { width: 58, fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  celula: { flex: 1, height: 36, borderRadius: 8, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  celulaBaixa: { height: 22 },
  // Dezesseis casas no celular: tudo mais estreito, com um respiro entre os tempos.
  linhaFina: { gap: 2 },
  nomeFino: { width: 44, fontSize: 10 },
  celulaFina: { borderRadius: 4, borderWidth: 1 },
  outroTempo: { marginLeft: 4 },
  marcaFina: { fontSize: 12 },
  contagemFina: { fontSize: 11 },
  cheia: { backgroundColor: cores.primariaClara },
  agora: { borderColor: cores.primaria },
  marca: { fontFamily: fontes.tituloForte, fontSize: 16, color: cores.primariaTexto },
  contagem: { flex: 1, textAlign: 'center', fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  pecas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  peca: { flexGrow: 1, flexBasis: 90, minHeight: 80, borderRadius: 16, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', padding: 8 },
  nomePeca: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
  tecla: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
