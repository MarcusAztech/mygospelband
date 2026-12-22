/**
 * Dias fixos em que a pessoa não pode tocar ("todo domingo de manhã", "todo 1º sábado do mês").
 * Guardados em indisponibilidades.recorrencia num pedaço pequeno do RRULE (RFC 5545):
 *   FREQ=WEEKLY;BYDAY=SU      toda semana
 *   FREQ=MONTHLY;BYDAY=1SU    1º a 4º do mês
 *   FREQ=MONTHLY;BYDAY=-1SU   último do mês
 * inicio/fim guardam a primeira ocorrência: a data a partir de quando vale e o horário do dia (manhã, tarde…).
 */

/** Brasília não tem horário de verão desde 2019: as contas de dia e hora usam UTC−3 fixo. */
const FUSO_MS = 3 * 60 * 60 * 1000;
const CODIGOS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const FIM_DO_DIA = 24 * 60 - 1;

export const PERIODOS_DO_DIA = {
  dia: { rotulo: 'O dia todo', de: 0, ate: FIM_DO_DIA },
  manha: { rotulo: 'De manhã', de: 0, ate: 12 * 60 },
  tarde: { rotulo: 'À tarde', de: 12 * 60, ate: 18 * 60 },
  noite: { rotulo: 'À noite', de: 18 * 60, ate: FIM_DO_DIA },
} as const;
export type PeriodoDoDia = keyof typeof PERIODOS_DO_DIA;

/** Dia da semana (0 = domingo) e qual dele no mês: null = toda semana, 1–4, ou -1 = o último. */
export interface RegraFixa { semana: number; ordem: number | null }

export const REGRA_FIXA = /^FREQ=(WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)|MONTHLY;BYDAY=(-1|[1-4])(SU|MO|TU|WE|TH|FR|SA))$/;

export function lerRegraFixa(recorrencia: string): RegraFixa | null {
  const m = REGRA_FIXA.exec(recorrencia);
  if (!m) return null;
  if (m[2]) return { semana: CODIGOS.indexOf(m[2] as (typeof CODIGOS)[number]), ordem: null };
  return { semana: CODIGOS.indexOf(m[4] as (typeof CODIGOS)[number]), ordem: Number(m[3]) };
}

export function escreverRegraFixa(r: RegraFixa): string {
  const dia = CODIGOS[r.semana]!;
  return r.ordem === null ? `FREQ=WEEKLY;BYDAY=${dia}` : `FREQ=MONTHLY;BYDAY=${r.ordem}${dia}`;
}

function local(d: Date) {
  const l = new Date(d.getTime() - FUSO_MS);
  const ano = l.getUTCFullYear();
  const mes = l.getUTCMonth();
  return {
    ano, mes, dia: l.getUTCDate(), semana: l.getUTCDay(),
    minutos: l.getUTCHours() * 60 + l.getUTCMinutes(),
    chave: Date.UTC(ano, mes, l.getUTCDate()),
    diasNoMes: new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate(),
  };
}

/** A data cai num dia fixo da regra (no dia e no horário certos)? */
export function caiNaRegra(regra: RegraFixa, data: Date): boolean {
  const d = local(data);
  if (d.semana !== regra.semana) return false;
  if (regra.ordem === -1) return d.dia + 7 > d.diasNoMes;
  if (regra.ordem !== null) return Math.ceil(d.dia / 7) === regra.ordem;
  return true;
}

/** A pessoa marcou que não pode nesta data? Vale para período comum e para dia fixo. */
export function indisponivelEm(i: { inicio: Date | string; fim: Date | string; recorrencia?: string | null }, data: Date): boolean {
  const inicio = new Date(i.inicio);
  const fim = new Date(i.fim);
  if (!i.recorrencia) return inicio <= data && data <= fim;
  const regra = lerRegraFixa(i.recorrencia);
  if (!regra) return false;
  const a = local(inicio);
  const b = local(fim);
  const d = local(data);
  if (d.chave < a.chave || !caiNaRegra(regra, data)) return false;
  const ate = b.chave > a.chave ? FIM_DO_DIA : b.minutos;
  return d.minutos >= a.minutos && d.minutos <= ate;
}

/** Monta o que vai para a API: vale a partir de hoje, no período do dia escolhido. */
export function novoDiaFixo(regra: RegraFixa, periodo: PeriodoDoDia, hoje = new Date()): { inicio: string; fim: string; recorrencia: string } {
  const h = local(hoje);
  const base = Date.UTC(h.ano, h.mes, h.dia) + FUSO_MS;
  const p = PERIODOS_DO_DIA[periodo];
  return {
    inicio: new Date(base + p.de * 60_000).toISOString(),
    fim: new Date(base + p.ate * 60_000 + (p.ate === FIM_DO_DIA ? 59_999 : 0)).toISOString(),
    recorrencia: escreverRegraFixa(regra),
  };
}

/** "Todo domingo, de manhã", "Todo 1º sábado do mês", "Última sexta do mês, à noite". */
/** "Todo domingo", "Todo 1º sábado do mês", "Última sexta do mês". */
export function descreverRegraFixa(regra: RegraFixa): string {
  const nome = NOMES[regra.semana]!;
  const feminino = regra.semana >= 1 && regra.semana <= 5;
  const todo = feminino ? 'Toda' : 'Todo';
  return regra.ordem === null ? `${todo} ${nome}`
    : regra.ordem === -1 ? `${feminino ? 'Última' : 'Último'} ${nome} do mês`
    : `${todo} ${regra.ordem}${feminino ? 'ª' : 'º'} ${nome} do mês`;
}

export function descreverDiaFixo(i: { inicio: Date | string; fim: Date | string; recorrencia: string }): string {
  const regra = lerRegraFixa(i.recorrencia);
  if (!regra) return 'Dia fixo';
  const quando = descreverRegraFixa(regra);
  const a = local(new Date(i.inicio)).minutos;
  const b = local(new Date(i.fim)).minutos;
  const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const periodo = a === 0 && b >= FIM_DO_DIA ? ''
    : a === 0 && b === 12 * 60 ? ', de manhã'
    : a === 12 * 60 && b === 18 * 60 ? ', à tarde'
    : a === 18 * 60 && b >= FIM_DO_DIA ? ', à noite'
    : `, das ${hora(a)} às ${hora(b)}`;
  return quando + periodo;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2027-01" → "janeiro" (ou "janeiro de 2027" com o ano). */
export function nomeDoMes(mes: string, comAno = false): string {
  const [ano, m] = mes.split('-').map(Number);
  const nome = MESES[(m ?? 1) - 1] ?? mes;
  return comAno ? `${nome} de ${ano}` : nome;
}

/** O mês de Brasília da data, "2027-01". */
export function mesDe(data: Date): string {
  const l = new Date(data.getTime() - FUSO_MS);
  return `${l.getUTCFullYear()}-${String(l.getUTCMonth() + 1).padStart(2, '0')}`;
}
