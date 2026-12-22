import { type CompassoRitmo, type ExercicioRitmo, type FiguraRitmo, inicios, MEDIDA_RITMO, type NivelOuvido, type RitmoParaRepetir, type RodadaEco, type RodadaRitmo } from '@mgb/contratos';
import { type Embaralhar, sorteio } from './ouvido.js';

/*
 * Treino de leitura de ritmo. Cada compasso é montado com células prontas (um ou dois tempos),
 * para sair sempre algo que se toca de verdade, e nunca figuras jogadas.
 */

const n = (dura: FiguraRitmo['dura']): FiguraRitmo => ({ dura, pausa: false });
const p = (dura: FiguraRitmo['dura']): FiguraRitmo => ({ dura, pausa: true });
type Celula = FiguraRitmo[];

const SEMINIMAS: Celula[] = [[n(4)], [n(8)], [p(4)]];
const COLCHEIAS: Celula[] = [[n(2), n(2)], [n(6), n(2)]];
const SINCOPES: Celula[] = [[n(2), n(4), n(2)], [p(2), n(2)], [n(3), n(1)], [n(1), n(1), n(1), n(1)]];
const COMPOSTO: Celula[] = [[n(6)], [n(4), n(2)], [n(2), n(2), n(2)], [p(2), n(2), n(2)]];

/** `novas`: o que o nível ensina. Todo compasso dele leva uma ou duas dessas. */
const NIVEIS: Record<NivelOuvido, { base: Celula[]; novas: Celula[]; bpm: number }> = {
  1: { base: SEMINIMAS, novas: [], bpm: 72 },
  2: { base: SEMINIMAS, novas: COLCHEIAS, bpm: 76 },
  3: { base: [[n(4)], ...COLCHEIAS], novas: SINCOPES, bpm: 66 },
};
const BPM_COMPOSTO = 56;

const tamanho = (c: Celula) => c.reduce((s, f) => s + f.dura, 0);

/** Todas as formas de encher o compasso. Célula de dois tempos só começa em tempo que o ouvido sente forte. */
function encher(celulas: Celula[], total: number, em = 0): Celula[][] {
  if (em === total) return [[]];
  return celulas.filter((c) => em + tamanho(c) <= total && !(total === 16 && tamanho(c) === 8 && em % 8 !== 0))
    .flatMap((c) => encher(celulas, total, em + tamanho(c)).map((resto) => [c, ...resto]));
}

function compassosPossiveis(nivel: NivelOuvido, compasso: CompassoRitmo): Celula[] {
  const { base, novas } = NIVEIS[nivel];
  const composto = compasso === '6/8';
  return encher(composto ? COMPOSTO : [...base, ...novas], MEDIDA_RITMO[compasso].compasso).filter((celulas) => {
    const quantasNovas = celulas.filter((c) => novas.includes(c)).length;
    return (composto || !novas.length || (quantasNovas >= 1 && quantasNovas <= 2))
      && celulas.flat().filter((f) => f.pausa).length <= 1 && inicios(celulas.flat()).length >= 2;
  }).map((celulas) => celulas.flat());
}

const diferenca = (a: number[], b: number[]) => a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length;

/** As erradas são as mais parecidas com a certa, mas nenhuma soa igual a outra. */
function opcoesParecidas(certa: Celula, possiveis: Celula[], embaralhar: Embaralhar): Celula[] {
  const vistos = new Set([inicios(certa).join()]);
  const erradas = embaralhar(possiveis).sort((a, b) => diferenca(inicios(a), inicios(certa)) - diferenca(inicios(b), inicios(certa)))
    .filter((c) => { const som = inicios(c).join(); return !vistos.has(som) && !!vistos.add(som); }).slice(0, 2);
  return embaralhar([certa, ...erradas]);
}

/** Seis exercícios: dois de ouvir e quatro de ler e tocar. No difícil, os últimos de cada tipo são em 6/8. */
export function montarRodadaDeRitmo(semente: number, nivel: NivelOuvido): RodadaRitmo {
  const embaralhar = sorteio(semente);
  const ultimo: CompassoRitmo = nivel === 3 ? '6/8' : '4/4';
  const usados = new Set<Celula>();
  const montar = (id: string, tipo: ExercicioRitmo['tipo'], compasso: CompassoRitmo): ExercicioRitmo => {
    const possiveis = compassosPossiveis(nivel, compasso);
    const tirar = (serve: (c: Celula) => boolean = () => true) => {
      const c = embaralhar(possiveis).find((x) => serve(x) && ![...usados].some((u) => JSON.stringify(u) === JSON.stringify(x)))!;
      usados.add(c);
      return c;
    };
    const comum = { id, compasso, bpm: compasso === '6/8' ? BPM_COMPOSTO : NIVEIS[nivel].bpm };
    if (tipo === 'ouvir') {
      const certa = tirar();
      const opcoes = opcoesParecidas(certa, possiveis, embaralhar);
      return { ...comum, tipo, opcoes, certa: opcoes.indexOf(certa) };
    }
    return { ...comum, tipo, compassos: [tirar((c) => nivel === 3 || !c[0]!.pausa), tirar()] };
  };
  return {
    nivel,
    exercicios: [
      montar('1', 'ouvir', '4/4'), montar('2', 'tocar', '4/4'), montar('3', 'tocar', '3/4'),
      montar('4', 'ouvir', ultimo), montar('5', 'tocar', '4/4'), montar('6', 'tocar', ultimo),
    ],
  };
}

const PARA_REPETIR: Record<NivelOuvido, [CompassoRitmo, quantos: 1 | 2][]> = {
  1: Array(5).fill(['4/4', 1]), 2: Array(5).fill(['4/4', 1]), 3: [['4/4', 1], ['4/4', 1], ['4/4', 2], ['6/8', 1], ['4/4', 2]],
};

/** Cinco ritmos para ouvir e repetir. O primeiro compasso começa no 1: é por ele que a pessoa sabe onde entrar. */
export function montarRodadaDeEco(semente: number, nivel: NivelOuvido): RodadaEco {
  const embaralhar = sorteio(semente);
  const usados = new Set<string>();
  const ritmos = PARA_REPETIR[nivel].map(([compasso, quantos], i): RitmoParaRepetir => {
    const compassos: Celula[] = [];
    while (compassos.length < quantos) {
      const c = embaralhar(compassosPossiveis(nivel, compasso))
        .find((x) => (compassos.length > 0 || !x[0]!.pausa) && !usados.has(`${compasso} ${inicios(x).join()}`))!;
      usados.add(`${compasso} ${inicios(c).join()}`);
      compassos.push(c);
    }
    return { id: `${i + 1}`, compasso, bpm: compasso === '6/8' ? BPM_COMPOSTO : NIVEIS[nivel].bpm, compassos };
  });
  return { nivel, ritmos };
}
