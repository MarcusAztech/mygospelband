import { tr } from '@/lib/idioma';
import type { ExtensaoVoz, TomSugerido } from '@mgb/contratos';
import { lerTom, NOTAS } from '../tom';
import { nomeNota } from './avaliacao';

/** Regras da extensão da voz, sem som nem tela. */

/** O microfone só procura entre estas notas; fora daqui é barulho. */
export const NOTA_MINIMA = 36, NOTA_MAXIMA = 84;
/** A nota precisa durar isto para valer: um guincho no meio do caminho não é voz que se use. */
const FIRME_MS = 700;
/** Quanto a afinação pode balançar em volta do meio (vibrato), em semitons. */
const BALANCO = 0.6;
/** Parte das leituras que precisa ter som e estar perto do meio. */
const MINIMO_FIRME = 0.85;

/** Vai recebendo as leituras do microfone e devolve a nota sustentada mais grave (ou mais aguda) até agora. */
export function criarCaca(lado: 'grave' | 'aguda'): (t: number, hz: number | null) => number | null {
  let leituras: { t: number; midi: number | null }[] = [];
  let achada: number | null = null;
  let inicio: number | null = null;
  return (t, hz) => {
    inicio ??= t;
    leituras = [...leituras.filter((l) => l.t > t - FIRME_MS), { t, midi: hz === null ? null : 69 + 12 * Math.log2(hz / 440) }];
    if (t - inicio < FIRME_MS) return achada;
    const notas = leituras.flatMap((l) => (l.midi === null ? [] : [l.midi])).sort((a, b) => a - b);
    const meio = notas[Math.floor(notas.length / 2)];
    if (meio === undefined || notas.filter((n) => Math.abs(n - meio) <= BALANCO).length < leituras.length * MINIMO_FIRME) return achada;
    const nota = Math.round(meio);
    if (nota < NOTA_MINIMA || nota > NOTA_MAXIMA) return achada;
    achada = achada === null ? nota : lado === 'grave' ? Math.min(achada, nota) : Math.max(achada, nota);
    return achada;
  };
}

/** C4 é o Dó central. */
export const nomeComOitava = (n: number) => `${nomeNota(n)}${Math.floor(n / 12) - 1}`;

export function descreverVoz({ grave, aguda }: ExtensaoVoz): string {
  const n = aguda - grave;
  const tamanho = n < 12 ? tr('menos de uma oitava') : n < 17 ? tr('uma oitava') : n < 23 ? tr('uma oitava e meia') : n < 29 ? tr('duas oitavas') : tr('mais de duas oitavas');
  return tr('Do {0} ao {1}: {2}.', nomeComOitava(grave), nomeComOitava(aguda), tamanho);
}

/** Ponto de partida dos seletores da melodia: uma oitava a partir da tônica, na região em que todo mundo reconhece. */
export function extremosIniciais(tom: string): ExtensaoVoz {
  const tonica = Math.max(0, (NOTAS as readonly string[]).indexOf(lerTom(tom)?.nota ?? 'C'));
  const grave = 55 + ((tonica - 55 % 12) + 12) % 12;
  return { grave, aguda: grave + 12 };
}

export function fraseDoTom(nome: string, { tom, cabe }: TomSugerido, atual: string): string {
  if (cabe === 'nao_cabe') return tr('A melodia é maior do que a voz de {0}. O tom que menos aperta é {1}.', nome, tom);
  if (tom === atual) return cabe === 'folgado' ? tr('{0} cabe com folga na voz de {1}.', tom, nome) : tr('{0} é o melhor tom para a voz de {1}, mas fica no limite.', tom, nome);
  return tr('Pela voz de {0}, {1} fica melhor{2}.', nome, tom, cabe === 'justo' ? tr(', mas ainda no limite') : '');
}
