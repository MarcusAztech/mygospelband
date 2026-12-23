import type { AulaAberta } from '@mgb/contratos';
import type { Href } from 'expo-router';
import { lerAcorde } from '../musicas/acorde';

/** Para continuar depois da aula, sem nota: a ferramenta que combina com o que ela ensinou. */
export interface FerramentaDaAula { titulo: string; motivo: string; rota: Href }

const AFINADOR: FerramentaDaAula = { titulo: 'Abrir o afinador', motivo: 'Use sempre antes de tocar: ele fica na Escola, em Ferramentas.', rota: '/ferramentas' };
const respirar = (motivo: string): FerramentaDaAula => ({ titulo: 'Respirar para cantar', motivo, rota: '/respirar' });
const maos = (exercicio: string, motivo: string): FerramentaDaAula => ({ titulo: 'Exercício de mão', motivo, rota: { pathname: '/maos', params: { exercicio } } });

/** Aula sem linha aqui, e sem acordes para a banda, não oferece nada. */
const POR_AULA: Record<string, FerramentaDaAula> = {
  'violao-1-1': AFINADOR, 'guitarra-1-1': AFINADOR, 'baixo-1-1': AFINADOR,
  'voz-1-1': respirar('A nota firme vem do ar que sai por igual.'),
  'voz-4-3': respirar('Frase comprida pede ar até o fim.'),
  'voz-5-4': respirar('Segurar o fim da frase é questão de fôlego.'),
  'bateria-3-2': maos('simples', 'Virada limpa começa com as duas mãos soando iguais.'),
  'bateria-5-4': maos('duplo', 'Ganhe controle nas duas mãos para a virada sair limpa.'),
  'bateria-6-2': maos('simples', 'Mãos alternadas e iguais são a base deste chimbal.'),
  'bateria-6-4': maos('acento-que-anda', 'Ponha o toque forte onde quiser dentro da semicolcheia.'),
  'bateria-7-2': maos('paradiddle-diddle', 'Seis toques por tempo, como no 6/8.'),
};

const MINIMO_DE_ACORDES = 3;

/** Os acordes do último exercício que tenha uma sequência de verdade. */
function bandaDaAula(exercicios: AulaAberta['exercicios']): FerramentaDaAula | null {
  for (const e of [...exercicios].reverse()) {
    if (e.tipo !== 'progressao' && e.tipo !== 'cifras' && e.tipo !== 'acompanhar') continue;
    const seguidos = e.acordes.map((a) => a.nome).filter((nome, i, todos) => nome !== todos[i - 1]);
    // A banda dá a volta sozinha: o primeiro de novo no fim soaria dobrado.
    if (seguidos.length > 1 && seguidos.at(-1) === seguidos[0]) seguidos.pop();
    const lidos = seguidos.map(lerAcorde);
    if (lidos.some((l) => !l) || new Set(lidos.map((l) => l!.raiz)).size < MINIMO_DE_ACORDES) continue;
    const tempo = e.tipo === 'acompanhar' ? { bpm: String(e.bpm), ...(e.compasso && { compasso: e.compasso }) } : {};
    return {
      titulo: 'Tocar com a banda', motivo: `Os acordes desta aula, com bateria e baixo, quantas voltas quiser: ${seguidos.join(' ')}.`,
      rota: { pathname: '/acordes', params: { modo: 'tocar', acordes: seguidos.join(' '), ...tempo } },
    };
  }
  return null;
}

export const ferramentaDaAula = ({ id, exercicios }: Pick<AulaAberta, 'id' | 'exercicios'>): FerramentaDaAula | null => POR_AULA[id] ?? bandaDaAula(exercicios);
