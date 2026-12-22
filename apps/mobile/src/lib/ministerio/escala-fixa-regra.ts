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


/** "📌 Bia · Violão em 05/01: marcou que não pode." */
export function fraseFixoFora(f: { data: string; nome: string; funcao: string; motivo: 'nao_pode' | 'outro' }): string {
  const dia = new Date(f.data).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  return `📌 ${f.nome} · ${f.funcao} em ${dia}: ${f.motivo === 'nao_pode' ? 'marcou que não pode' : 'ainda não está na escala'}.`;
}
