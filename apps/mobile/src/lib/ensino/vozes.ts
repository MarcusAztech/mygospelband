import { tr } from '@/lib/idioma';
import { FAIXA_DO_NAIPE, Naipe, type AcordeEmVozes, type Exercicio, type ExtensaoVoz } from '@mgb/contratos';

/** Regras de cantar em vozes, sem som nem tela. */

export const NOME_DO_NAIPE: Record<Naipe, string> = { soprano: tr('Soprano'), contralto: tr('Contralto'), tenor: tr('Tenor'), baixo: 'Baixo' };

/** O naipe com o meio da faixa mais perto do meio da voz da pessoa. */
export function naipeDaVoz(voz: ExtensaoVoz): Naipe {
  const distancia = (n: Naipe) => Math.abs(FAIXA_DO_NAIPE[n].grave + FAIXA_DO_NAIPE[n].aguda - voz.grave - voz.aguda);
  return Naipe.options.reduce((a, b) => (distancia(b) < distancia(a) ? b : a));
}

export const exercicioDaLinha = (acordes: AcordeEmVozes[], naipe: Naipe, comOutras: boolean): Extract<Exercicio, { tipo: 'cantar' }> => ({
  id: `vozes-${naipe}`, tipo: 'cantar', instrucao: '', notas: acordes.map((a) => a[naipe]),
  toleranciaCents: 50, segundosPorNota: 1.2, referencia: comOutras ? 'nenhuma' : 'nota',
});

export const outrasVozes = (acordes: AcordeEmVozes[], naipe: Naipe) => acordes.map((a) => Naipe.options.filter((n) => n !== naipe).map((n) => a[n]));

const PASSO = 1.5;
/** As quatro vozes juntas, com a escolhida na frente. */
export const sonsDoCoro = (acordes: AcordeEmVozes[], naipe: Naipe) =>
  acordes.flatMap((a, i) => Naipe.options.map((n) => ({ nota: a[n], em: i * PASSO, dura: PASSO, volume: n === naipe ? 0.3 : 0.1 })));
export const sonsDaLinha = (acordes: AcordeEmVozes[], naipe: Naipe) =>
  acordes.map((a, i) => ({ nota: a[naipe], em: i * PASSO, dura: PASSO, volume: 0.3 }));
