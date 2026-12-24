import { tr } from '@/lib/idioma';
import type { FraseDeOuvido, NivelOuvido } from '@mgb/contratos';
import { nomeNota } from './avaliacao';
import { andar, type Leitura } from './ler-notas';

/** Regras de repetir a frase de ouvido no app, sem som nem tela. */

/** Com o que a pessoa responde: o teclado (da tela ou por cabo) ou o instrumento no microfone. */
export type EntradaDaFrase = 'teclado' | 'cordas' | 'baixo';
export const ENTRADAS_DA_FRASE: { valor: EntradaDaFrase; rotulo: string }[] = [
  { valor: 'teclado', rotulo: 'Teclado' }, { valor: 'cordas', rotulo: tr('Violão ou guitarra') }, { valor: 'baixo', rotulo: 'Baixo' },
];

type Notas = FraseDeOuvido['notas'];
const mesmaNota = (a: number, b: number) => (a - b) % 12 === 0;

/** No teclado a oitava conta. No microfone não: cada instrumento toca a frase na sua região. */
export function responderFrase(e: Leitura, tocada: number, notas: Notas, entrada: EntradaDaFrase): Leitura {
  const alvos = notas.map((n) => n.midi);
  if (entrada === 'teclado') return andar(e, tocada, alvos);
  // A corda que acabou de valer pode soar de novo, e a frase nunca repete nota.
  if (e.em > 0 && mesmaNota(tocada, alvos[e.em - 1]!)) return e;
  return andar(e, tocada, alvos, mesmaNota);
}

/** A primeira nota é dada pelo app: a conta é das outras, achadas de primeira. */
export function notaDaFrase({ deprimeira }: Leitura): number {
  const achadas = deprimeira.slice(1);
  return Math.round((achadas.filter(Boolean).length / Math.max(1, achadas.length)) * 100);
}

export function dicaDaVez({ em, erros, errada }: Leitura, notas: Notas, entrada: EntradaDaFrase): string {
  const alvo = notas[em];
  if (!alvo) return '';
  const comeco = tr('Começa em {0}.', alvo.nome);
  if (!erros || errada === null) return em === 0 ? comeco : tr('Nota {0} de {1}.', em + 1, notas.length);
  const ouvi = entrada === 'teclado' ? tr('Essa não.') : tr('Ouvi {0}.', nomeNota(errada));
  if (em === 0) return `${ouvi} ${comeco}`;
  if (erros > 1) return tr('É {0}.', alvo.nome);
  if (entrada === 'teclado') return tr('{0} A nota certa é mais {1}.', ouvi, errada > alvo.midi ? 'grave' : 'aguda');
  // A oitava do instrumento é outra: "mais grave" enganaria, mas o caminho a partir da nota anterior vale em qualquer uma.
  const antes = notas[em - 1]!;
  return tr('{0} Depois do {1}, a frase {2}.', ouvi, antes.nome, alvo.midi > antes.midi ? 'sobe' : 'desce');
}

const PASSO = 0.6;
const FIM = 1.4;
export const sonsDaFrase = (notas: Notas) => notas.map((n, i) => ({ nota: n.midi, em: Math.round(i * PASSO * 10) / 10, dura: i === notas.length - 1 ? FIM : PASSO }));
/** Em milissegundos, com folga para o som sair do ar antes de o microfone valer. */
export const duracaoDaFrase = (notas: Notas) => ((notas.length - 1) * PASSO + FIM + 0.3) * 1000;

export const NIVEIS_FRASES: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Três notas, perto uma da outra.') },
  2: { nome: tr('Normal'), explica: tr('Quatro notas, com saltos curtos.') },
  3: { nome: tr('Difícil'), explica: tr('Cinco notas, com saltos maiores e tons menores.') },
};
