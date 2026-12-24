import { LOCALE } from '@/lib/idioma';
/** Contas de calendário da tela "Dias em que não posso tocar". Sem React, para testar. */

export interface Periodo { id: string; inicio: string; fim: string }

/** Meia-noite (hora do aparelho) do dia da data. */
export function inicioDoDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Último instante do dia da data (hora do aparelho). */
export function fimDoDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

/** Dias do mês numa grade que começa no domingo; null nas casas vazias do começo. */
export function gradeDoMes(ano: number, mes: number): (Date | null)[] {
  const primeiro = new Date(ano, mes, 1);
  const total = new Date(ano, mes + 1, 0).getDate();
  const casas: (Date | null)[] = Array.from({ length: primeiro.getDay() }, () => null);
  for (let d = 1; d <= total; d++) casas.push(new Date(ano, mes, d));
  return casas;
}

/** O período que cobre algum momento do dia, se houver. */
export function periodoDoDia(dia: Date, periodos: Periodo[]): Periodo | undefined {
  const a = inicioDoDia(dia).getTime();
  const b = fimDoDia(dia).getTime();
  return periodos.find((p) => new Date(p.inicio).getTime() <= b && new Date(p.fim).getTime() >= a);
}

/** Do primeiro ao último dia tocado, em qualquer ordem, cobrindo os dias inteiros. */
export function periodoEntre(a: Date, b: Date): { inicio: string; fim: string } {
  const [x, y] = a <= b ? [a, b] : [b, a];
  return { inicio: inicioDoDia(x).toISOString(), fim: fimDoDia(y).toISOString() };
}

/** "12/01" ou "12/01 a 15/01". */
export function rotuloPeriodo(p: { inicio: string; fim: string }): string {
  const f = (d: Date) => d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });
  const a = new Date(p.inicio);
  const b = new Date(p.fim);
  return inicioDoDia(a).getTime() === inicioDoDia(b).getTime() ? f(a) : `${f(a)} a ${f(b)}`;
}
