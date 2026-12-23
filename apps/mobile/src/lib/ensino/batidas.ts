import { BATIDA_COMUM, type Batida, type BatidasCombinadas, compassoDaBatida, type Exercicio, InstrumentoBatida, type PecaBateria, type Treino } from '@mgb/contratos';
import { medidaDoExercicio } from './compasso';

/** As batidas da biblioteca viradas em exercício e em som. Sem React, para poder testar. */

const COMPASSOS_DO_TREINO = 4;
const COMPASSOS_PARA_OUVIR = 2;
const MAO_DO_TEMPO = ['chimbal', 'prato'] as const;
export const TEMPOS_DO_COMPASSO = { '4/4': 4, '3/4': 3, '6/8': 2 } as const;

/** O compasso que a grade mostra parada: nas batidas de vários compassos, a virada está no fim. */
export const ultimoCompasso = ({ compasso, tempos }: Batida) => Math.max(0, tempos / TEMPOS_DO_COMPASSO[compasso] - 1);

/** Repete o desenho até completar tantos compassos. */
function repetir({ compasso, tempos, golpes }: Batida, compassos: number) {
  const total = Math.ceil((compassos * TEMPOS_DO_COMPASSO[compasso]) / tempos) * tempos;
  return { tempos: total, golpes: Array.from({ length: total / tempos }, (_, v) => golpes.map((g) => ({ ...g, tempo: v * tempos + g.tempo }))).flat() };
}

export const andamentoDaBatida = (b: Pick<Batida, 'bpmDe' | 'bpmAte'>, bpm: number) => Math.min(b.bpmAte, Math.max(b.bpmDe, bpm));

export function porAndamento(itens: Batida[], bpm: number) {
  const serve = (b: Batida) => andamentoDaBatida(b, bpm) === bpm;
  return { servem: itens.filter(serve), outras: itens.filter((b) => !serve(b)) };
}

export function exercicioDaBatida(b: Batida, bpm: number, compassos = COMPASSOS_DO_TREINO): Extract<Exercicio, { tipo: 'batida' | 'levada' }> {
  const { tempos, golpes } = repetir(b, compassos);
  const comum = { id: b.id, instrucao: b.quando, bpm, compasso: b.compasso, tempos };
  const pecas = golpes.flatMap(({ tempo, peca }) => (peca ? [{ tempo, peca }] : []));
  return pecas.length ? { ...comum, tipo: 'levada', golpes: pecas } : { ...comum, tipo: 'batida', golpes: golpes.map(({ tempo, sentido }) => ({ tempo, sentido })) };
}

export type ParteDaBatida = { rotulo: string; batida: Batida };

/**
 * A levada da bateria em partes, para juntar aos poucos: a mão que marca o tempo, o bumbo e a caixa, na ordem das
 * aulas. Nas que têm virada, a levada e o compasso da virada. A última é sempre a inteira; vazio quando não há o que dividir.
 */
export function partesDaBatida(b: Batida): ParteDaBatida[] {
  const inteira = { rotulo: 'Inteira', batida: b };
  const parte = (rotulo: string, quando: string, golpes: Batida['golpes'], tempos = b.tempos) => ({ rotulo, batida: { ...b, quando, golpes, tempos } });
  if (ultimoCompasso(b) > 0) {
    const t = TEMPOS_DO_COMPASSO[b.compasso];
    const compasso = (n: number) => b.golpes.filter((g) => g.tempo >= n * t && g.tempo < (n + 1) * t).map((g) => ({ ...g, tempo: g.tempo - n * t }));
    // O primeiro compasso tem o prato da volta: a levada que se repete é a do segundo.
    return [
      parte('Só a levada', 'Primeiro a levada, sem a virada. Ela precisa sair sem pensar.', compasso(1), t),
      parte('Só a virada', 'Agora só o compasso da virada, repetido. Conte em voz alta.', compasso(ultimoCompasso(b)), t),
      inteira,
    ];
  }
  const partes = juntandoAsPecas(b.golpes);
  return partes.length ? [...partes.map((x) => parte(x.rotulo, x.dica, x.golpes)), inteira] : [];
}

/** Os golpes de cada passo até a levada completa, sem ela: a mão que marca o tempo e depois o bumbo. Vazio sem essa mão ou sem mais nada. */
function juntandoAsPecas<G extends { peca?: PecaBateria }>(golpes: G[]): { rotulo: string; dica: string; golpes: G[] }[] {
  const tem = (peca: PecaBateria) => golpes.some((g) => g.peca === peca);
  const mao = MAO_DO_TEMPO.filter(tem);
  if (!mao.length || !(tem('bumbo') || tem('caixa'))) return [];
  const so = (...pecas: PecaBateria[]) => golpes.filter((g) => g.peca && pecas.includes(g.peca));
  return [
    { rotulo: mao.length > 1 ? 'Só a mão' : `Só o ${mao[0]}`, dica: 'Comece pela mão que marca o tempo, com a mesma força em todos os toques.', golpes: so(...mao) },
    ...(tem('bumbo') && tem('caixa') ? [{ rotulo: 'Com o bumbo', dica: 'A mão continua igual. Agora entra o pé.', golpes: so(...mao, 'bumbo') }] : []),
  ];
}

/** Um passo antes do exercício pedido: só algumas peças ou mais devagar. */
export type ParteParaTreinar<E extends Exercicio = Exercicio> = { rotulo: string; ex: E };
type Levada = Extract<Exercicio, { tipo: 'levada' }>;

/** A levada de uma aula ou de uma música em partes, sem a inteira. Vazio quando a mão some num compasso: aí a parte teria um buraco. */
export function partesDoExercicio(ex: Exercicio): ParteParaTreinar<Levada>[] {
  if (ex.tipo !== 'levada') return [];
  const m = medidaDoExercicio(ex);
  const compassoDe = (tempo: number) => Math.floor(Math.round(tempo * m.passosPorTempo) / m.passosPorCompasso);
  const comMao = new Set(ex.golpes.filter((g) => MAO_DO_TEMPO.some((p) => p === g.peca)).map((g) => compassoDe(g.tempo)));
  if (comMao.size < Math.ceil((ex.tempos * m.passosPorTempo) / m.passosPorCompasso)) return [];
  return juntandoAsPecas(ex.golpes).map(({ rotulo, dica, golpes }) => ({ rotulo, ex: { ...ex, instrucao: dica, golpes } }));
}

/** Sol maior aberto, da corda grossa para a fina; no baixo, um Sol que o alto-falante do celular ainda toca. */
export const ACORDE = [43, 47, 50, 55, 59, 67];
const FINAS = 3;
const SOL_DO_BAIXO = 43;
/** As cordas na ordem em que a mão passa: subindo, só as finas. */
export const cordasDoGolpe = (sentido?: 'baixo' | 'cima') => (sentido === 'cima' ? ACORDE.slice(-FINAS).reverse() : ACORDE);
/** Tempo que a palheta leva de uma corda à outra. */
const ENTRE_CORDAS = 0.012;

export type SomDaBatida = { em: number; volume: number } & ({ peca: PecaBateria } | { nota: number; dura: number });

type Golpes = { tempo: number; peca?: PecaBateria; sentido?: 'baixo' | 'cima' }[];
type Escrito = { bpm: number; tempos: number };
const segundos = (bpm: number) => (tempo: number) => (tempo * 60) / bpm;

/** Sem uma marca em cada tempo, quem ouve não sabe onde a batida cai. */
const marcaDosTempos = ({ bpm, tempos }: Escrito) =>
  Array.from({ length: tempos }, (_, t): SomDaBatida => ({ em: segundos(bpm)(t), volume: 0.5, peca: 'chimbal' }));

function sonsDosGolpes(golpes: Golpes, instrumento: InstrumentoBatida, escrito: Escrito): SomDaBatida[] {
  const seg = segundos(escrito.bpm);
  if (instrumento === 'bateria') return golpes.flatMap((g) => (g.peca ? [{ em: seg(g.tempo), volume: 1, peca: g.peca }] : []));
  const mao = golpes.flatMap((g, i): SomDaBatida[] => {
    const dura = seg((golpes[i + 1]?.tempo ?? escrito.tempos) - g.tempo);
    if (instrumento === 'baixo') return [{ em: seg(g.tempo), dura, volume: 0.4, nota: SOL_DO_BAIXO }];
    return cordasDoGolpe(g.sentido).map((nota, k) => ({ em: seg(g.tempo) + k * ENTRE_CORDAS, dura: dura - k * ENTRE_CORDAS, volume: g.sentido === 'cima' ? 0.09 : 0.11, nota }));
  });
  return [...marcaDosTempos(escrito), ...mao];
}

/** Os sons em segundos a partir do começo. */
export function sonsDaBatida(b: Batida, instrumento: InstrumentoBatida, bpm: number): SomDaBatida[] {
  const { tempos, golpes } = repetir(b, COMPASSOS_PARA_OUVIR);
  return sonsDosGolpes(golpes, instrumento, { bpm, tempos });
}

/** O app toca sempre, reveza com a pessoa ou só marca o tempo. */
export type ModoDeTocar = 'exemplo' | 'revezar' | 'pulso';
const COMPASSOS_NA_VEZ = 2;

/** Se o compasso `n`, contado a partir de zero, é da pessoa. Desenho de vários compassos não se parte ao meio. */
export function suaVez(b: Batida, modo: ModoDeTocar, n: number): boolean {
  if (modo !== 'revezar') return modo === 'pulso';
  return Math.floor(n / Math.max(COMPASSOS_NA_VEZ, ultimoCompasso(b) + 1)) % 2 === 1;
}

/** Um compasso só, para repetir sem parar. Os segundos contam do começo dele. */
export function sonsDoCompassoDaBatida(b: Batida, instrumento: InstrumentoBatida, bpm: number, n: number, modo: ModoDeTocar): SomDaBatida[] {
  const tempos = TEMPOS_DO_COMPASSO[b.compasso];
  if (suaVez(b, modo, n)) return marcaDosTempos({ bpm, tempos });
  const de = (n % (ultimoCompasso(b) + 1)) * tempos;
  const golpes = b.golpes.filter((g) => g.tempo >= de && g.tempo < de + tempos).map((g) => ({ ...g, tempo: g.tempo - de }));
  return sonsDosGolpes(golpes, instrumento, { bpm, tempos });
}

/** Como um exercício de tempo deve soar, inteiro. */
export function sonsDoExemplo(ex: Extract<Exercicio, { tipo: 'batida' | 'levada' | 'acompanhar' }>, instrumento?: 'violao' | 'baixo'): SomDaBatida[] {
  if (ex.tipo === 'levada') return sonsDosGolpes(ex.golpes, 'bateria', ex);
  // O exercício não diz o instrumento, e nem toda tela sabe. Mão que sobe só existe na batida de acorde; sem ela, uma nota por golpe serve ao baixo e às cordas.
  if (ex.tipo === 'batida') return sonsDosGolpes(ex.golpes, instrumento ?? (ex.golpes.some((g) => g.sentido === 'cima') ? 'violao' : 'baixo'), ex);
  const seg = segundos(ex.bpm);
  return [...marcaDosTempos(ex), ...ex.acordes.flatMap((a, i) => {
    const dura = seg((ex.acordes[i + 1]?.tempo ?? ex.tempos) - a.tempo);
    return a.notas.map((nota): SomDaBatida => ({ em: seg(a.tempo), dura, volume: 0.6 / a.notas.length, nota }));
  })];
}

/** O que levar do treino de uma música para a biblioteca. Nulo quando não há batida para ela. */
export function batidasDaMusica({ musicaId, titulo, instrumento, compasso, bpm }: Pick<Treino, 'musicaId' | 'titulo' | 'instrumento' | 'compasso' | 'bpm'>) {
  const qual = InstrumentoBatida.safeParse(instrumento).data;
  const c = compassoDaBatida(compasso);
  return qual && c && bpm ? { instrumento: qual, compasso: c, bpm, musica: titulo, musicaId } : null;
}

const NOMES: [InstrumentoBatida, string][] = [['bateria', 'bateria'], ['violao', 'violão'], ['guitarra', 'guitarra'], ['baixo', 'baixo']];

/** O que a liderança combinou para a música, numa frase. Nulo sem nada combinado. */
export function fraseDoCombinado(itens: BatidasCombinadas['itens']): string | null {
  const partes = NOMES.flatMap(([i, nome]) => itens.filter((x) => x.instrumento === i).map((x) => `${nome} em “${x.batida.nome}”`));
  return partes.length ? `Combinado com a banda: ${[partes.slice(0, -1).join(', '), partes.at(-1)].filter(Boolean).join(' e ')}.` : null;
}

/** O que dá para desfazer na batida da música. `minha` é a escolha guardada no aparelho; nulo segue a igreja ou, sem combinado, a comum. */
export function trocasDaBatida({ instrumento, batida, batidaDaIgreja }: Pick<Treino, 'instrumento' | 'batida' | 'batidaDaIgreja'>, minha: string | null) {
  const nome = instrumento === 'bateria' ? 'levada' : 'batida';
  const trocas: { titulo: string; id: string | null }[] = [];
  if (batidaDaIgreja && minha && minha !== batidaDaIgreja.id) trocas.push({ titulo: `Usar a combinada com a banda: ${batidaDaIgreja.nome}`, id: null });
  if (minha !== BATIDA_COMUM && (batida || minha)) trocas.push(batidaDaIgreja ? { titulo: `Usar a ${nome} comum`, id: BATIDA_COMUM } : { titulo: `Voltar para a ${nome} comum`, id: null });
  return trocas;
}

/** `musica` é o que veio do treino pelo endereço da tela. Fora do andamento da batida, o treino voltaria para a comum. */
export const serveNaMusica = (b: Batida, musica: { compasso?: string; bpm?: string }) =>
  b.compasso === musica.compasso && andamentoDaBatida(b, Number(musica.bpm)) === Number(musica.bpm);
