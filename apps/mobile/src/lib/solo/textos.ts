import type { NotaDoSolo, Solo } from '@mgb/contratos';
import { notaDaCorda } from '../ensino/avaliacao';
import { andar, type Leitura } from '../ensino/ler-notas';

/** O que a tela diz de cada nota e as regras do "Sua vez", sem som nem desenho. */

const DEDOS = ['', 'indicador', 'médio', 'anelar', 'mínimo'];

export const NIVEL_DO_SOLO = ['', 'Para começar', 'Intermediário', 'Avançado'];

const bend = (semitons: number) => (semitons === 1 ? 'bend de meio tom' : semitons === 2 ? 'bend de um tom' : 'bend de um tom e meio');

/** "1ª corda, casa 15, dedo anelar, bend de um tom e vibrato". `antes` diz se o ligado sobe ou desce. */
export function dizerNota(nota: NotaDoSolo, antes?: NotaDoSolo): string {
  const jeito = {
    palheta: null, deslize: 'deslize até aqui sem soltar', tapping: 'bata com a mão direita', harmonico: 'harmônico de palheta',
    ligado: antes && antes.casa > nota.casa ? 'solte o dedo de cima (pull-off)' : 'martele sem palhetar (hammer-on)',
  }[nota.tecnica];
  const fim = [jeito, nota.sobe ? bend(nota.sobe) : null, nota.vibrato ? 'vibrato' : null].filter(Boolean).join(' e ');
  return [`${nota.corda}ª corda`, nota.casa ? `casa ${nota.casa}` : 'solta', nota.dedo ? `dedo ${DEDOS[nota.dedo]}` : null, fim || null].filter(Boolean).join(', ');
}

/** O sinal que a tablatura usa em cima do número. */
export function sinalDaNota(nota: NotaDoSolo, antes?: NotaDoSolo): string {
  const tecnica = { palheta: '', deslize: antes && antes.casa > nota.casa ? '\\' : '/', tapping: 'T', harmonico: 'PH', ligado: antes && antes.casa > nota.casa ? 'p' : 'h' }[nota.tecnica];
  return `${tecnica}${nota.sobe ? (nota.sobe === 1 ? '↑½' : nota.sobe === 2 ? '↑1' : '↑1½') : ''}${nota.vibrato ? '~' : ''}`;
}

/** No bend valem a nota da casa e a de chegada. A oitava não conta: o microfone às vezes ouve a de cima. */
export function valeANota(solo: Pick<Solo, 'afinacao'>, nota: NotaDoSolo, tocada: number): boolean {
  const casa = notaDaCorda(solo.afinacao, nota.corda, nota.casa);
  return [casa, casa + nota.sobe].some((n) => (tocada - n) % 12 === 0);
}

/** Uma nota tocada no "Sua vez": a certa anda, a errada fica. O resto da nota anterior ainda soando não conta como erro. */
export function responderSolo(e: Leitura, tocada: number, solo: Pick<Solo, 'afinacao'>, notas: NotaDoSolo[]): Leitura {
  const nota = notas[e.em];
  if (!nota) return e;
  const vale = valeANota(solo, nota, tocada);
  if (!vale && e.em > 0 && valeANota(solo, notas[e.em - 1]!, tocada)) return e;
  return andar(e, tocada, notas.map((_, i) => i), () => vale);
}

export const pularNota = (e: Leitura): Leitura => ({ em: e.em + 1, erros: 0, errada: null, deprimeira: [...e.deprimeira, false] });

export const notasDaParte = (solo: Pick<Solo, 'notas' | 'partes'>, parte: number | null): NotaDoSolo[] => {
  const p = parte === null ? null : solo.partes[parte];
  return p ? solo.notas.filter((n) => n.em >= p.de && n.em < p.ate) : solo.notas;
};

export const duracaoFalada = (segundos: number) => (segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min${segundos % 60 ? ` ${segundos % 60} s` : ''}`);
