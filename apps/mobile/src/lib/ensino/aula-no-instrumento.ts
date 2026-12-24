import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { notaDaCorda, notasDaForma } from './avaliacao';
import { juntar } from '../prontidao-dados';
import { acordeNoGolpe, type SomDaBatida, sonsDoExemplo } from './batidas';
import { medidaDoExercicio } from './compasso';
import { escritaDoCompasso, type ExercicioDeGolpes, golpesDoCompasso, quantosCompassos } from './compassos-do-exercicio';
import { dedosDasNotas, fraseDaMao } from './dedos-das-notas';
import { dedosDaMao } from './dedo-da-nota';
import { dedosNasTeclas, type DedosNasTeclas, NUMERO_NA_TECLA } from './dedos-do-acorde';

/* O que a aula ensina, desenhado no instrumento antes de praticar. Sai dos próprios exercícios: nunca discorda deles. */

/** De quem é a batida da aula. */
export type QuemBate = 'violao' | 'guitarra' | 'baixo';
interface Posicao { corda: number; casa: number }

export type Desenho =
  | { tipo: 'teclas'; notas: number[] }
  | { tipo: 'forma'; casas: (number | null)[] }
  | { tipo: 'braco'; afinacao: number[]; posicoes: Posicao[] }
  | { tipo: 'grade'; ex: ExercicioDeGolpes; compasso: number };
export interface Quadro {
  rotulo: string; desenho: Desenho; sons: SomDaBatida[];
  /** O que soa junto sem acender nada no desenho. */
  fundo?: SomDaBatida[];
  /** Segundos de uma volta. Sem ele, a última nota ocupa o mesmo espaço que a anterior. */
  volta?: number;
  /** O que acende a cada instante, quando notas soam juntas. Sem ele, uma por vez, na ordem dos sons. */
  momentos?: Momento[];
  /** No braço, onde cada som é tocado: a mesma nota existe em mais de uma corda. */
  onde?: Posicao[];
  /** Nas cordas, o dedo de cada lugar apertado. Só quando a mão fica parada. */
  dedosNoBraco?: (Posicao & { dedo: number })[];
  /** No teclado, que dedo vai em cada tecla. */
  maos?: { dedos: DedosNasTeclas; explica: string; /** Numa nota por vez. O acorde diz as mãos pelos dedos. */ mao?: 'direita' | 'esquerda' };
}

const CORDAS_DO_VIOLAO = 6;
/** Mais do que isto vira uma parede de botões. */
const MAXIMO = 8;
const PARA_OUVIR = 16;
const POR_NOTA = 0.55;
const DURACAO_DO_ACORDE = 1.8;

export const umaPorVez = (notas: number[]): SomDaBatida[] => notas.slice(0, PARA_OUVIR).map((nota, i) => ({ nota, em: i * POR_NOTA, dura: POR_NOTA * 1.2, volume: 0.3 }));
const juntas = (notas: number[]): SomDaBatida[] => notas.map((nota) => ({ nota, em: 0, dura: DURACAO_DO_ACORDE, volume: 0.6 / notas.length }));

const teclas = (rotulo: string, notas: number[], sons: SomDaBatida[]): Quadro => ({ rotulo, desenho: { tipo: 'teclas', notas: [...new Set(notas)].sort((a, b) => a - b) }, sons });
const doAcorde = ({ nome, notas }: { nome: string; notas: number[] }): Quadro => {
  const dedos = dedosNasTeclas(notas);
  return { ...teclas(nome, notas, juntas(notas)), ...(dedos && { maos: { dedos, explica: NUMERO_NA_TECLA } }) };
};
export const noBraco = (rotulo: string, afinacao: number[], tocadas: Posicao[], sons: SomDaBatida[]): Quadro => ({
  rotulo, sons, onde: tocadas.map(({ corda, casa }) => ({ corda, casa })),
  desenho: { tipo: 'braco', afinacao, posicoes: tocadas.filter((p, i) => tocadas.findIndex((x) => x.corda === p.corda && x.casa === p.casa) === i).map(({ corda, casa }) => ({ corda, casa })) },
});

/** Um quadro para cada compasso diferente: o primeiro e os que mudam. */
function compassosDiferentes(ex: ExercicioDeGolpes, instrumento?: QuemBate): Quadro[] {
  const m = medidaDoExercicio(ex);
  const vistos = new Set<string>();
  return Array.from({ length: quantosCompassos(ex) }, (_, compasso) => {
    const golpes = golpesDoCompasso(ex, compasso);
    const inicio = (compasso * m.passosPorCompasso) / m.passosPorTempo;
    const acordes = ex.tipo === 'batida' ? ex.acordes?.map((a) => ({ ...a, tempo: a.tempo - inicio })) : undefined;
    const nomes = acordes && [...new Set(golpes.map((g) => acordeNoGolpe(acordes, g.tempo, acordes[0]!.casas.length > 4 ? 'cordas' : 'baixo').nome))];
    const escrito = `${escritaDoCompasso(ex, compasso)}${nomes ?? ''}`;
    if (!golpes.length || vistos.has(escrito)) return [];
    vistos.add(escrito);
    return [{ rotulo: ex.tipo === 'levada' ? 'A levada' : nomes && acordes!.length > 1 ? tr('A batida em {0}', juntar(nomes)) : 'A batida', desenho: { tipo: 'grade' as const, ex, compasso }, sons: sonsDoExemplo({ ...ex, tempos: m.passosPorCompasso / m.passosPorTempo, golpes, ...(acordes && { acordes }) } as ExercicioDeGolpes, instrumento) }];
  }).flat();
}

function doExercicio(ex: Exercicio, instrumento?: QuemBate): Quadro[] {
  switch (ex.tipo) {
    case 'notas': {
      const naMao = dedosDasNotas(ex.notas);
      return [{ ...teclas(tr('As notas'), ex.notas, umaPorVez(ex.notas)), ...(naMao && { maos: { ...naMao, explica: fraseDaMao(naMao) } }) }];
    }
    // De memória, mostrar as notas antes entregaria o exercício.
    case 'cantar': return ex.referencia === 'nenhuma' ? [] : [teclas(tr('As notas'), ex.notas, umaPorVez(ex.notas))];
    case 'ritmo': return [teclas(tr('A nota'), [ex.nota], umaPorVez([ex.nota]))];
    case 'acorde': return [doAcorde(ex)];
    case 'progressao': case 'acompanhar': return ex.acordes.map(doAcorde);
    case 'afinar': return [noBraco(tr('As cordas soltas'), ex.afinacao, ex.afinacao.map((_, i) => ({ corda: ex.afinacao.length - i, casa: 0 })), umaPorVez(ex.afinacao))];
    case 'cordas': {
      const quadro = noBraco(tr('No braço'), ex.afinacao, ex.notas, umaPorVez(ex.notas.map((n) => notaDaCorda(ex.afinacao, n.corda, n.casa))));
      const dedos = dedosDaMao(ex.notas);
      const lugares = quadro.desenho.tipo === 'braco' ? quadro.desenho.posicoes : [];
      return [{ ...quadro, ...(dedos && { dedosNoBraco: lugares.flatMap((l) => {
        const dedo = dedos[ex.notas.findIndex((n) => n.corda === l.corda && n.casa === l.casa)];
        return dedo ? [{ ...l, dedo }] : [];
      }) }) }];
    }
    case 'cifras': return ex.acordes.map(({ nome, casas }) => {
      const sons = juntas(notasDaForma(ex.afinacao, casas));
      return casas.length === CORDAS_DO_VIOLAO ? { rotulo: nome, desenho: { tipo: 'forma', casas }, sons }
        : noBraco(nome, ex.afinacao, casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: casas.length - i, casa }])), sons);
    });
    case 'batida': case 'levada': return compassosDiferentes(ex, instrumento);
    // Só no treino de uma música, que não é aula.
    case 'musica': case 'musica-canto': return [];
  }
}

/** O que acende no desenho, para saber se um quadro cabe dentro de outro. */
function pecas({ rotulo, desenho: d }: Quadro): string[] {
  if (d.tipo === 'teclas') return d.notas.map((n) => `${rotulo} ${n}`);
  if (d.tipo === 'braco') return d.posicoes.map((p) => `${rotulo} ${p.corda}/${p.casa}`);
  if (d.tipo === 'forma') return [`${rotulo} ${d.casas}`];
  return [`${rotulo} ${escritaDoCompasso(d.ex, d.compasso)}`];
}

export function quadrosDaAula(exercicios: Exercicio[], instrumento?: QuemBate): Quadro[] {
  const todos = exercicios.flatMap((ex) => doExercicio(ex, instrumento).map((q) => ({ q, ex, tem: new Set(pecas(q)) })));
  const cabeEm = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));
  const unicos = todos.filter(({ tem }, i) => !todos.some((o, j) => j !== i && cabeEm(tem, o.tem) && (o.tem.size > tem.size || j < i)));
  // Dois quadros com o mesmo nome: o número diz de qual exercício é, e o compasso, qual deles.
  const numero = ({ q, ex }: (typeof todos)[number]) => [...new Set(unicos.filter((o) => o.q.rotulo === q.rotulo).map((o) => o.ex))].indexOf(ex) + 1;
  return unicos.slice(0, MAXIMO).map((u, i) => {
    const { q, ex } = u;
    const { rotulo, desenho } = q;
    if (ex.tipo === 'acorde' || (ex.tipo !== 'batida' && 'acordes' in ex)) {
      const antes = unicos.slice(0, i).filter((o) => o.q.rotulo === rotulo).length;
      return { ...q, rotulo: `${rotulo}${antes ? tr(', outra forma{0}', antes > 1 ? ` ${antes}` : '') : ''}` };
    }
    const n = numero(u);
    const compasso = desenho.tipo === 'grade' ? desenho.compasso : 0;
    return { ...q, rotulo: `${rotulo}${n > 1 ? ` ${n}` : ''}${compasso ? tr(', compasso {0}', compasso + 1) : ''}` };
  });
}

export interface Momento { /** Segundos a partir do começo do som. */ em: number; notas?: number[]; posicoes?: Posicao[]; /** Qual das notas do trecho, a partir de zero: o mesmo lugar pode soar mais de uma vez. */ vez?: number; passo?: number }

/** O que acende enquanto soa. Vazio quando tudo soa junto e o desenho já mostra tudo. */
export function momentosDe({ desenho: d, sons, onde, momentos }: Quadro): Momento[] {
  if (momentos) return momentos;
  if (d.tipo === 'grade') {
    const m = medidaDoExercicio(d.ex);
    return Array.from({ length: m.passosPorCompasso }, (_, passo) => ({ em: (passo * 60) / d.ex.bpm / m.passosPorTempo, passo }));
  }
  if (!sons.some((s) => s.em > 0)) return [];
  if (d.tipo === 'braco') return sons.map(({ em }, i) => ({ em, posicoes: [onde![i]!], vez: i }));
  return sons.flatMap((s) => ('nota' in s ? [{ em: s.em, notas: [s.nota] }] : []));
}

const DEVAGAR = 2;

/** Quanto dura uma volta: a última nota ocupa o mesmo espaço que a anterior. Nulo quando tudo soa junto. */
function duracaoDaVolta(momentos: Momento[]): number | null {
  const [ultimo, antes] = [...new Set(momentos.map((m) => m.em))].sort((a, b) => b - a);
  return antes === undefined ? null : ultimo! * 2 - antes;
}

/** O som e as luzes de um quadro, na velocidade do exercício ou na metade dela, uma vez ou várias sem parar. */
export function paraTocar(quadro: Quadro, devagar: boolean, voltas = 1): { sons: SomDaBatida[]; momentos: Momento[] } {
  const vezes = devagar ? DEVAGAR : 1;
  const luzes = momentosDe(quadro);
  const volta = quadro.volta ?? duracaoDaVolta(luzes);
  const repetir = <T extends { em: number }>(itens: T[]) => Array.from({ length: volta === null ? 1 : voltas }, (_, v) => itens.map((x) => ({ ...x, em: (x.em + v * (volta ?? 0)) * vezes }))).flat();
  return {
    sons: [...repetir(quadro.sons), ...repetir(quadro.fundo ?? [])].map((s) => ('dura' in s ? { ...s, dura: s.dura * vezes } : s)),
    momentos: repetir(luzes),
  };
}
