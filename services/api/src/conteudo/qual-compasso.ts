import type { NivelOuvido, PecaBateria, PerguntaCompasso, RodadaCompasso, SomDoTrecho } from '@mgb/contratos';
import { sorteio } from './ouvido.js';

/*
 * Treino de dizer o compasso de ouvido. Sem banco: a mesma semente dá sempre a mesma rodada.
 * Todas as opções andam na mesma colcheia: quem responde pela velocidade erra, quem ouve o apoio acerta.
 */

type Rotulo = '3/4' | '4/4' | '6/8' | '5/4' | '7/8';
type Jeito = 'reta' | 'cheia' | 'mao';

/**
 * Um compasso, uma colcheia por espaço. Bateria: B bumbo, C caixa, H chimbal.
 * Mão: x a raiz no grave, y a quinta no grave, o o acorde. Ponto é silêncio.
 */
const COMPASSOS: Record<Rotulo, Record<Jeito, string> & { conta: string }> = {
  '3/4': { reta: 'BH H CH H CH H', cheia: 'BH H H BH CH H', mao: 'x . o . o .', conta: 'três tempos iguais. Conte UM, dois, três. É o balanço de valsa' },
  '4/4': { reta: 'BH H CH H BH H CH H', cheia: 'BH H CH H BH BH CH H', mao: 'x . o . y . o .', conta: 'quatro tempos iguais. Conte UM, dois, três, quatro' },
  '6/8': { reta: 'BH H H CH H H', cheia: 'BH H H CH H BH', mao: 'x o o y o o', conta: 'seis batidas rápidas em dois grupos de três. Conte UM, dois, três, QUATRO, cinco, seis' },
  '5/4': { reta: 'BH H CH H CH H BH H CH H', cheia: 'BH H H BH CH H BH H CH H', mao: 'x . o . o . y . o .', conta: 'cinco tempos, um grupo de três e um de dois. Conte UM, dois, três, QUATRO, cinco' },
  '7/8': { reta: 'BH H CH H BH H H', cheia: 'BH H CH H BH CH H', mao: 'x o y o y o o', conta: 'sete batidas rápidas, em dois, dois e três. Conte UM, dois, UM, dois, UM, dois, três' },
};
const PECAS: Record<string, PecaBateria> = { B: 'bumbo', C: 'caixa', H: 'chimbal' };

const NIVEIS: Record<NivelOuvido, { compassos: Rotulo[]; jeitos: Jeito[] }> = {
  1: { compassos: ['3/4', '4/4', '6/8'], jeitos: ['reta'] },
  2: { compassos: ['3/4', '4/4', '6/8'], jeitos: ['cheia', 'mao'] },
  3: { compassos: ['3/4', '4/4', '6/8', '5/4', '7/8'], jeitos: ['cheia', 'mao'] },
};
const PERGUNTAS = 6;

/** Um acorde por compasso, em semitons a partir do tom; `m` é menor. O vizinho é sempre outro. */
const CAMINHOS: { raiz: number; menor?: boolean }[][] = [
  [{ raiz: 0 }, { raiz: 5 }, { raiz: 7 }, { raiz: 0 }],
  [{ raiz: 0 }, { raiz: 7 }, { raiz: 9, menor: true }, { raiz: 5 }],
  [{ raiz: 0 }, { raiz: 9, menor: true }, { raiz: 5 }, { raiz: 7 }],
];
const TONS = [0, 2, 4, 5, 7, 9];
const MS_POR_PASSO = [240, 265, 290];

/** O grave entre Mi 1 e Mi♭ 2 do teclado, e o acorde fechado perto do Dó central. */
const grave = (n: number) => 40 + ((n - 40) % 12 + 12) % 12;
const noMeio = (n: number) => 55 + ((n - 55) % 12 + 12) % 12;

function escrever(rotulo: Rotulo, jeito: Jeito, tom: number, caminho: (typeof CAMINHOS)[number]) {
  const passos = COMPASSOS[rotulo][jeito].split(' ');
  const sons = caminho.flatMap(({ raiz, menor }, c): SomDoTrecho[] => {
    const nota = tom + raiz;
    const acorde = [0, menor ? 3 : 4, 7].map((i) => noMeio(nota + i));
    const comeca = c * passos.length;
    const daMao: Record<string, number[]> = { x: [grave(nota)], y: [grave(nota + 7)], o: acorde };
    // Com a bateria, o acorde soa o compasso inteiro por baixo.
    const base = jeito === 'mao' ? [] : [{ passo: comeca, dura: passos.length, pecas: [], notas: [grave(nota), ...acorde] }];
    return [...base, ...passos.flatMap((letras, i): SomDoTrecho[] => (letras === '.' ? [] : jeito === 'mao'
      ? [{ passo: comeca + i, dura: letras === 'o' ? 1 : 2, pecas: [], notas: daMao[letras]! }]
      : [{ passo: comeca + i, dura: 1, pecas: [...letras].map((l) => PECAS[l]!), notas: [] }]))];
  });
  return { rotulo, passos: passos.length * caminho.length, sons };
}

export function montarRodadaDeCompasso(semente: number, nivel: NivelOuvido): RodadaCompasso {
  const embaralhar = sorteio(semente);
  const { compassos, jeitos } = NIVEIS[nivel];
  // Todos aparecem; o que faltar para seis repete algum.
  const certos = embaralhar([...compassos, ...embaralhar(compassos).slice(0, PERGUNTAS - compassos.length)]);
  const comoToca = embaralhar(Array.from({ length: PERGUNTAS }, (_, i) => jeitos[i % jeitos.length]!));
  return {
    nivel,
    perguntas: certos.map((certo, i): PerguntaCompasso => {
      const [tom, caminho, msPorPasso] = [embaralhar(TONS)[0]!, embaralhar(CAMINHOS)[0]!, embaralhar(MS_POR_PASSO)[0]!];
      return {
        id: `c${i + 1}`, msPorPasso, certa: compassos.indexOf(certo),
        opcoes: compassos.map((r) => escrever(r, comoToca[i]!, tom, caminho)),
        explicacao: `Era ${certo}: ${COMPASSOS[certo].conta}.`,
      };
    }),
  };
}
