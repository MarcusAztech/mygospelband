import { escreverRegraFixa } from '@mgb/contratos';

export type Qual = 'toda' | '1' | '2' | '3' | '4' | '-1';
export const QUAIS: { valor: Qual; rotulo: string }[] = [
  { valor: 'toda', rotulo: 'Toda semana' }, { valor: '1', rotulo: '1ª do mês' }, { valor: '2', rotulo: '2ª' },
  { valor: '3', rotulo: '3ª' }, { valor: '4', rotulo: '4ª' }, { valor: '-1', rotulo: 'Última' },
];

/** Monta a regra do dia fixo a partir das escolhas da tela. */
export function regraDaEscolha(dia: number, qual: Qual): string {
  return escreverRegraFixa({ semana: dia, ordem: qual === 'toda' ? null : Number(qual) });
}

