import { tr, LOCALE } from '@/lib/idioma';
import type { InstrumentoEnsino, MesDePratica, PraticaDoDia } from '@mgb/contratos';
import { gradeDoMes } from '../calendario';
import { NIVEL, RAPIDOS } from './treinos-rapidos';

/** Hoje em Brasília, que é o dia que vale para a prática. O Brasil não tem horário de verão. */
export const hojeEmBrasilia = (agora = Date.now()): string => new Date(agora - 3 * 3_600_000).toISOString().slice(0, 10);

const anoEMes = (mes: string) => mes.split('-').map(Number) as [number, number];

export function mesAoLado(mes: string, passo: number): string {
  const [ano, m] = anoEMes(mes);
  return new Date(Date.UTC(ano, m - 1 + passo, 1)).toISOString().slice(0, 7);
}

export function nomeDoMes(mes: string): string {
  const [ano, m] = anoEMes(mes);
  return new Date(ano, m - 1, 1).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase());
}

/** As casas do calendário, do domingo ao sábado; nula é o vazio antes do dia 1. */
export function casasDoMes({ mes, dias }: MesDePratica) {
  const [ano, m] = anoEMes(mes);
  const minutos = new Map(dias.map((d) => [Number(d.dia.slice(8)), d.minutos]));
  return gradeDoMes(ano, m - 1).map((d) => d && { dia: d.getDate(), minutos: minutos.get(d.getDate()) ?? 0 });
}

const contarDias = (n: number) => `${n} ${n === 1 ? tr('dia') : tr('dias')}`;
const tempo = (min: number) => (min < 60 ? `${min} min` : [`${Math.floor(min / 60)} h`, ...(min % 60 ? [`${min % 60} min`] : [])].join(' '));

export function fraseDoMes({ dias }: MesDePratica): string {
  if (!dias.length) return tr('Nenhum dia de prática neste mês.');
  return tr('{0} de prática, {1} no total.', contarDias(dias.length), tempo(dias.reduce((s, d) => s + d.minutos, 0)));
}

/** Compara dias, e não minutos: voltar mais vezes é o que firma. Nula para quem começou neste mês. */
export function fraseDaComparacao({ mes, dias, antes, primeiroMes }: MesDePratica, hoje: string): string | null {
  if (!primeiroMes || primeiroMes >= mes) return null;
  const ate = hoje.startsWith(mes) ? tr(' até este dia') : '';
  const diferenca = dias.length - antes.dias;
  if (!diferenca) return tr('Os mesmos dias do mês anterior{0}.', ate);
  return tr('{0} a {1} do que no mês anterior{2}.', contarDias(Math.abs(diferenca)), diferenca > 0 ? 'mais' : 'menos', ate);
}

export function nomeDoDia(dia: string): string {
  const [ano, m, d] = dia.split('-').map(Number) as [number, number, number];
  return new Date(ano, m - 1, d).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase());
}

export const NO_INSTRUMENTO: Record<InstrumentoEnsino, string> = { teclado: tr('no teclado'), voz: tr('no canto'), violao: tr('no violão'), guitarra: tr('na guitarra'), baixo: tr('no baixo'), bateria: tr('na bateria') };
const semNoNa = (texto: string) => texto.replace(/^n[oa] /, '');

/** Uma linha da lista do dia. */
export function linhaDaPratica(p: PraticaDoDia): { nome: string; detalhe: string } {
  const fim = tr('{0} min · nota {1}', p.minutos, p.nota);
  if (p.tipo === 'rapido') return { nome: RAPIDOS[p.treino].nome, detalhe: tr('Treino rápido · {0}{1}', p.nivel ? tr('nível {0} · ', NIVEL[p.nivel]) : '', fim) };
  const onde = NO_INSTRUMENTO[p.instrumento];
  if (p.tipo === 'aula') return { nome: p.titulo, detalhe: tr('Aula de {0} · {1}', semNoNa(onde), fim) };
  return { nome: p.titulo ?? tr('Música que não está mais nas suas igrejas'), detalhe: `${p.inteira ? tr('Música inteira') : tr('Treino')} ${onde} · ${fim}` };
}
