import { tr, LOCALE } from '@/lib/idioma';
import { escreverRegraFixa } from '@mgb/contratos';

export type Qual = 'toda' | '1' | '2' | '3' | '4' | '-1';
export const QUAIS: { valor: Qual; rotulo: string }[] = [
  { valor: 'toda', rotulo: tr('Toda semana') }, { valor: '1', rotulo: tr('1ª do mês') }, { valor: '2', rotulo: tr('2ª') },
  { valor: '3', rotulo: tr('3ª') }, { valor: '4', rotulo: tr('4ª') }, { valor: '-1', rotulo: tr('Última') },
];

/** Monta a regra do dia fixo a partir das escolhas da tela. */
export function regraDaEscolha(dia: number, qual: Qual): string {
  return escreverRegraFixa({ semana: dia, ordem: qual === 'toda' ? null : Number(qual) });
}


/** "📌 Bia · Violão em 05/01: marcou que não pode." */
export function fraseFixoFora(f: { data: string; nome: string; funcao: string; motivo: 'nao_pode' | 'outro' }): string {
  const dia = new Date(f.data).toLocaleDateString(LOCALE, { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  return `${tr('📌 {0} · {1} em {2}', f.nome, tr(f.funcao), dia)}: ${f.motivo === 'nao_pode' ? tr('marcou que não pode') : tr('ainda não está na escala')}.`;
}
