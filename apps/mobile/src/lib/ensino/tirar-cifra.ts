import { tr } from '@/lib/idioma';
import type { NivelOuvido, TrechoDeCifra } from '@mgb/contratos';
import type { Som } from './treino-ouvido';

/** Regras de tirar a cifra de ouvido, sem som nem tela. */

/** O que a pessoa escreveu em cada lugar: posição em `opcoes`, ou nulo. */
export type Escritos = (number | null)[];

/** Escreve no lugar e vai para o próximo vazio, dando a volta; com tudo cheio, fica. */
export function preencher(antes: Escritos, lugar: number, opcao: number): { escritos: Escritos; lugar: number } {
  const escritos = antes.map((e, i) => (i === lugar ? opcao : e));
  const vazios = escritos.flatMap((e, i) => (e === null ? [i] : []));
  return { escritos, lugar: vazios.find((i) => i > lugar) ?? vazios[0] ?? lugar };
}

const classes = (notas: number[]) => notas.map((n) => n % 12);

/** O que separa os dois acordes ao ouvido. */
function comparar({ nome: certo, notas: [baixo, ...cima] }: TrechoDeCifra['opcoes'][number], { nome: dito, notas: [baixoDito, ...cimaDita] }: TrechoDeCifra['opcoes'][number]): string {
  const comuns = classes(cima).filter((c) => classes(cimaDita).includes(c)).length;
  const porque = comuns === cima.length ? tr('As notas de cima são as mesmas: quem muda é o baixo.')
    : baixo! % 12 === baixoDito! % 12 ? tr('O baixo é o mesmo: preste atenção nas notas de cima.')
      : comuns === 2 ? tr('Eles têm duas notas em comum: siga o baixo para separar.') : tr('Cante a nota do baixo antes de escolher.');
  return tr('Era {0} e você escreveu {1}. {2}', certo, dito, porque);
}

export function conferirCifra({ opcoes, certos: certa }: TrechoDeCifra, escritos: Escritos): { certos: boolean[]; dica: string | null } {
  const certos = certa.map((c, i) => escritos[i] === c);
  const i = certos.indexOf(false);
  const dito = i < 0 ? null : escritos[i];
  return { certos, dica: dito === null || dito === undefined ? null : comparar(opcoes[certa[i]!]!, opcoes[dito]!) };
}

export function notaDaCifra(trechos: boolean[][]): number {
  const todos = trechos.flat();
  return Math.round((todos.filter(Boolean).length / Math.max(1, todos.length)) * 100);
}

/** Quanto dura cada acorde, em segundos: dá tempo de cantar o baixo. */
export const PASSO = 1.6;
const FIM = 2.4;

export const sonsDaCifra = ({ opcoes }: { opcoes: { notas: number[] }[] }, escritos: Escritos): Som[] =>
  escritos.flatMap((o, i) => (o === null ? [] : [{ notas: opcoes[o]!.notas, em: i * PASSO, dura: i === escritos.length - 1 ? FIM : PASSO }]));

export const escrever = ({ opcoes, certos }: TrechoDeCifra, como: 'nome' | 'grau') => certos.map((c) => opcoes[c]![como]).join('  ');

export const NIVEIS_CIFRA: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Quatro acordes seguidos, e só três para escolher.') },
  2: { nome: tr('Normal'), explica: tr('Quatro acordes seguidos, com cinco para escolher.') },
  3: { nome: tr('Difícil'), explica: tr('Seis acordes seguidos, com todos os do tom. No maior, alguns têm o baixo trocado.') },
};
