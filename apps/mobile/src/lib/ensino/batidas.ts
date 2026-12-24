import { tr } from '@/lib/idioma';
import { BATIDA_COMUM, type Batida, type BatidasCombinadas, compassoDaBatida, type Exercicio, InstrumentoBatida, type PecaBateria, type Treino } from '@mgb/contratos';
import { medidaDoExercicio } from './compasso';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';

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

export function exercicioDaBatida(b: Batida & { acordes?: AcordeNaBatida[] }, bpm: number, compassos = COMPASSOS_DO_TREINO): Extract<Exercicio, { tipo: 'batida' | 'levada' }> {
  const { tempos, golpes } = repetir(b, compassos);
  const comum = { id: b.id, instrucao: b.quando, bpm, compasso: b.compasso, tempos };
  const pecas = golpes.flatMap(({ tempo, peca }) => (peca ? [{ tempo, peca }] : []));
  return pecas.length ? { ...comum, tipo: 'levada', golpes: pecas } : { ...comum, tipo: 'batida', golpes: golpes.map(({ tempo, sentido }) => ({ tempo, sentido })), ...(b.acordes && { acordes: Array.from({ length: tempos / b.tempos }, (_, v) => b.acordes!.map((a) => ({ ...a, tempo: v * b.tempos + a.tempo }))).flat() }) };
}

export type ParteDaBatida = { rotulo: string; batida: Batida };

/**
 * A levada da bateria em partes, para juntar aos poucos: a mão que marca o tempo, o bumbo e a caixa, na ordem das
 * aulas. Nas que têm virada, a levada e o compasso da virada. A última é sempre a inteira; vazio quando não há o que dividir.
 */
export function partesDaBatida(b: Batida): ParteDaBatida[] {
  const inteira = { rotulo: tr('Inteira'), batida: b };
  const parte = (rotulo: string, quando: string, golpes: Batida['golpes'], tempos = b.tempos) => ({ rotulo, batida: { ...b, quando, golpes, tempos } });
  // Dois compassos são uma levada comprida, sem virada para treinar à parte.
  if (ultimoCompasso(b) === 1) return [];
  if (ultimoCompasso(b) > 0) {
    const t = TEMPOS_DO_COMPASSO[b.compasso];
    const compasso = (n: number) => b.golpes.filter((g) => g.tempo >= n * t && g.tempo < (n + 1) * t).map((g) => ({ ...g, tempo: g.tempo - n * t }));
    // O primeiro compasso tem o prato da volta: a levada que se repete é a do segundo.
    return [
      parte(tr('Só a levada'), tr('Primeiro a levada, sem a virada. Ela precisa sair sem pensar.'), compasso(1), t),
      parte(tr('Só a virada'), tr('Agora só o compasso da virada, repetido. Conte em voz alta.'), compasso(ultimoCompasso(b)), t),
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
    { rotulo: mao.length > 1 ? tr('Só a mão') : tr('Só o {0}', mao[0]), dica: tr('Comece pela mão que marca o tempo, com a mesma força em todos os toques.'), golpes: so(...mao) },
    ...(tem('bumbo') && tem('caixa') ? [{ rotulo: tr('Com o bumbo'), dica: tr('A mão continua igual. Agora entra o pé.'), golpes: so(...mao, 'bumbo') }] : []),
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

/** Um acorde, ou uma corda só, que a batida toca a partir de `tempo`. As casas vão da corda mais grossa para a mais fina. */
export interface AcordeNaBatida { tempo: number; nome: string; casas: (number | null)[] }
/** O que soa quando a aula não diz o acorde. */
const SEM_ACORDE: Record<'cordas' | 'baixo', AcordeNaBatida> = {
  cordas: { tempo: 0, nome: 'G', casas: [3, 2, 0, 0, 0, 3] },
  baixo: { tempo: 0, nome: tr('Sol'), casas: [3, null, null, null] },
};
const AFINACAO = { cordas: AFINACAO_VIOLAO, baixo: AFINACAO_BAIXO };
/** O alto-falante do celular não toca as notas mais graves do contrabaixo. */
const SOBE_O_BAIXO = 12;

/** O acorde que vale neste tempo. Terços de tempo não são exatos em ponto flutuante. */
export const acordeNoGolpe = (acordes: AcordeNaBatida[] | undefined, tempo: number, onde: 'cordas' | 'baixo' = 'cordas'): AcordeNaBatida =>
  acordes?.findLast((a) => a.tempo <= tempo + 0.01 && a.casas.length === AFINACAO[onde].length) ?? SEM_ACORDE[onde];
/** O acorde que vale num tempo (antes do primeiro, o primeiro) e o próximo que é outro. */
export function agoraEDepois<T extends { tempo: number; nome: string }>(acordes: T[], tempo: number): { atual: T; proximo: T | undefined } {
  const atual = acordes.findLast((a) => a.tempo <= tempo + 0.01) ?? acordes[0]!;
  return { atual, proximo: acordes.find((a) => a.tempo > tempo + 0.01 && a.nome !== atual.nome) };
}
/** Da corda mais grossa para a mais fina. */
export const notasDasCasas = ({ casas }: Pick<AcordeNaBatida, 'casas'>, onde: 'cordas' | 'baixo' = 'cordas') => casas.flatMap((casa, i) => (casa === null ? [] : [AFINACAO[onde][i]! + casa]));

const FINAS = 3;
/** As cordas na ordem em que a mão passa: subindo, só as finas. */
export const cordasDoGolpe = (notas: number[], sentido?: 'baixo' | 'cima') => (sentido === 'cima' ? notas.slice(-FINAS).reverse() : notas);
/** Uma corda sozinha precisa soar mais forte do que cada uma das seis juntas. */
const volumeDaCorda = (quantas: number, sentido?: 'baixo' | 'cima') => Math.min(0.3, 0.66 / quantas) * (sentido === 'cima' ? 0.82 : 1);
/** Tempo que a palheta leva de uma corda à outra. */
const ENTRE_CORDAS = 0.012;

export type SomDaBatida = { em: number; volume: number } & ({ peca: PecaBateria } | { nota: number; dura: number });

type Golpes = { tempo: number; peca?: PecaBateria; sentido?: 'baixo' | 'cima' }[];
type Escrito = { bpm: number; tempos: number; acordes?: AcordeNaBatida[] };
const segundos = (bpm: number) => (tempo: number) => (tempo * 60) / bpm;

/** Sem uma marca em cada tempo, quem ouve não sabe onde a batida cai. */
const marcaDosTempos = ({ bpm, tempos }: Pick<Escrito, 'bpm' | 'tempos'>) =>
  Array.from({ length: tempos }, (_, t): SomDaBatida => ({ em: segundos(bpm)(t), volume: 0.5, peca: 'chimbal' }));

function sonsDosGolpes(golpes: Golpes, instrumento: InstrumentoBatida, escrito: Escrito): SomDaBatida[] {
  const seg = segundos(escrito.bpm);
  if (instrumento === 'bateria') return golpes.flatMap((g) => (g.peca ? [{ em: seg(g.tempo), volume: 1, peca: g.peca }] : []));
  const mao = golpes.flatMap((g, i): SomDaBatida[] => {
    const dura = seg((golpes[i + 1]?.tempo ?? escrito.tempos) - g.tempo);
    if (instrumento === 'baixo') return [{ em: seg(g.tempo), dura, volume: 0.4, nota: notasDasCasas(acordeNoGolpe(escrito.acordes, g.tempo, 'baixo'), 'baixo')[0]! + SOBE_O_BAIXO }];
    const notas = notasDasCasas(acordeNoGolpe(escrito.acordes, g.tempo));
    return cordasDoGolpe(notas, g.sentido).map((nota, k) => ({ em: seg(g.tempo) + k * ENTRE_CORDAS, dura: dura - k * ENTRE_CORDAS, volume: volumeDaCorda(notas.length, g.sentido), nota }));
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
export function sonsDoCompassoDaBatida(b: Batida & { acordes?: AcordeNaBatida[] }, instrumento: InstrumentoBatida, bpm: number, n: number, modo: ModoDeTocar): SomDaBatida[] {
  const tempos = TEMPOS_DO_COMPASSO[b.compasso];
  if (suaVez(b, modo, n)) return marcaDosTempos({ bpm, tempos });
  const de = (n % (ultimoCompasso(b) + 1)) * tempos;
  const golpes = b.golpes.filter((g) => g.tempo >= de && g.tempo < de + tempos).map((g) => ({ ...g, tempo: g.tempo - de }));
  return sonsDosGolpes(golpes, instrumento, { bpm, tempos, acordes: b.acordes?.map((a) => ({ ...a, tempo: a.tempo - de })) });
}

/** Como um exercício de tempo deve soar, inteiro. */
export function sonsDoExemplo(ex: Extract<Exercicio, { tipo: 'batida' | 'levada' | 'acompanhar' }>, quem?: 'violao' | 'guitarra' | 'baixo'): SomDaBatida[] {
  const instrumento = quem === 'guitarra' ? undefined : quem;
  if (ex.tipo === 'levada') return sonsDosGolpes(ex.golpes, 'bateria', ex);
  // O exercício não diz o instrumento, e nem toda tela sabe. Mão que sobe só existe na batida de acorde; sem ela, uma nota por golpe serve ao baixo e às cordas.
  if (ex.tipo === 'batida') return sonsDosGolpes(ex.golpes, instrumento ?? (ex.golpes.some((g) => g.sentido === 'cima') || ex.acordes?.[0]?.casas.length === AFINACAO.cordas.length ? 'violao' : 'baixo'), ex);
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
  const partes = NOMES.flatMap(([i, nome]) => itens.filter((x) => x.instrumento === i).map((x) => tr('{0} em “{1}”', tr(nome), x.batida.nome)));
  return partes.length ? tr('Combinado com a banda: {0}.', [partes.slice(0, -1).join(', '), partes.at(-1)].filter(Boolean).join(tr(' e '))) : null;
}

/** O que dá para desfazer na batida da música. `minha` é a escolha guardada no aparelho; nulo segue a igreja ou, sem combinado, a comum. */
export function trocasDaBatida({ instrumento, batida, batidaDaIgreja }: Pick<Treino, 'instrumento' | 'batida' | 'batidaDaIgreja'>, minha: string | null) {
  const nome = instrumento === 'bateria' ? 'levada' : 'batida';
  const trocas: { titulo: string; id: string | null }[] = [];
  if (batidaDaIgreja && minha && minha !== batidaDaIgreja.id) trocas.push({ titulo: tr('Usar a combinada com a banda: {0}', batidaDaIgreja.nome), id: null });
  if (minha !== BATIDA_COMUM && (batida || minha)) trocas.push(batidaDaIgreja ? { titulo: tr('Usar a {0} comum', nome), id: BATIDA_COMUM } : { titulo: tr('Voltar para a {0} comum', nome), id: null });
  return trocas;
}

/** `musica` é o que veio do treino pelo endereço da tela. Fora do andamento da batida, o treino voltaria para a comum. */
export const serveNaMusica = (b: Batida, musica: { compasso?: string; bpm?: string }) =>
  b.compasso === musica.compasso && andamentoDaBatida(b, Number(musica.bpm)) === Number(musica.bpm);
