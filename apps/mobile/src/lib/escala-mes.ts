import { tr, LOCALE } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { nomeDoEvento } from './evento';

/*
 * Escala do mês: todos os cultos e ensaios de um mês, numa tela e numa mensagem para o grupo.
 * Datas no fuso de Brasília (as igrejas ainda não têm fuso próprio). Sem React Native, para testar.
 */

const FUSO = 'America/Sao_Paulo';
const MESES = [tr('janeiro'), tr('fevereiro'), tr('março'), tr('abril'), tr('maio'), tr('junho'), tr('julho'), tr('agosto'), tr('setembro'), tr('outubro'), tr('novembro'), tr('dezembro')];

export interface Mes { ano: number; mes: number } // mes de 0 a 11

/** Mês atual em Brasília. */
export function mesDe(agora: Date): Mes {
  const [ano, mes] = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit' }).format(agora).split('-');
  return { ano: Number(ano), mes: Number(mes) - 1 };
}

export const andarMes = (m: Mes, passo: number): Mes => {
  const t = m.ano * 12 + m.mes + passo;
  return { ano: Math.floor(t / 12), mes: ((t % 12) + 12) % 12 };
};

/** Começo e fim do mês em Brasília (UTC-3, sem horário de verão desde 2019). */
export function limitesDoMes(m: Mes): { de: string; ate: string } {
  const de = new Date(Date.UTC(m.ano, m.mes, 1, 3));
  const prox = andarMes(m, 1);
  const ate = new Date(Date.UTC(prox.ano, prox.mes, 1, 3) - 1);
  return { de: de.toISOString(), ate: ate.toISOString() };
}

export const nomeDoMes = (m: Mes) => tr('{0} {1}', `${MESES[m.mes]!.charAt(0).toUpperCase()}${MESES[m.mes]!.slice(1)}${tr(' de')}`, m.ano);

/** "Dom 06/12 · 19:00" */
export function diaCurto(iso: string): string {
  const d = new Date(iso);
  const semana = new Intl.DateTimeFormat(LOCALE, { timeZone: FUSO, weekday: 'short' }).format(d).replace('.', '');
  const dia = new Intl.DateTimeFormat(LOCALE, { timeZone: FUSO, day: '2-digit', month: '2-digit' }).format(d);
  const hora = new Intl.DateTimeFormat(LOCALE, { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(d);
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)} ${dia} · ${hora}`;
}

export interface LinhaFuncao { funcao: string; pessoas: { nome: string; confirmacao: Culto['escala'][number]['confirmacao']; eu: boolean }[] }

/** Agrupa a escala por função, sem quem recusou nem quem está em rascunho, na ordem em que as funções foram escaladas. */
export function porFuncao(c: Culto, meuId?: string): LinhaFuncao[] {
  const m = new Map<string, LinhaFuncao>();
  for (const e of c.escala) {
    if (e.confirmacao === 'recusado' || e.rascunho) continue;
    const l = m.get(e.funcao) ?? { funcao: e.funcao, pessoas: [] };
    l.pessoas.push({ nome: e.nome, confirmacao: e.confirmacao, eu: !!meuId && e.usuarioId === meuId });
    m.set(e.funcao, l);
  }
  return [...m.values()];
}

/**
 * Só os cultos do mês, em ordem. Com `soMeus`, só aqueles em que a pessoa está escalada (e não recusou);
 * com `ministerioId`, só os daquele ministério.
 */
export function cultosDoMes(cultos: Culto[], m: Mes, filtro: { meuId?: string; soMeus?: boolean; ministerioId?: string | null } = {}): Culto[] {
  const { de, ate } = limitesDoMes(m);
  return cultos
    .filter((c) => c.data >= de && c.data <= ate)
    .filter((c) => !filtro.ministerioId || c.ministerioId === filtro.ministerioId)
    .filter((c) => !filtro.soMeus || c.escala.some((e) => e.usuarioId === filtro.meuId && !e.rascunho && e.confirmacao !== 'recusado'))
    .sort((a, b) => a.data.localeCompare(b.data));
}

/** Escalas minhas ainda sem resposta, em cultos que não passaram: para confirmar todas de uma vez. */
export function minhasPendentes(cultos: Culto[], meuId: string | undefined, agora: Date): string[] {
  if (!meuId) return [];
  const desde = agora.toISOString();
  return cultos.filter((c) => c.data >= desde)
    .flatMap((c) => c.escala.filter((e) => e.usuarioId === meuId && !e.rascunho && e.confirmacao === 'pendente').map((e) => e.id));
}

const primeiro = (nome: string) => nome.split(' ')[0];

/** Mensagem para o grupo do WhatsApp com o mês inteiro. */
export function mensagemDoMes(cultos: Culto[], m: Mes, igreja?: string | null, link?: string | null): string {
  const linhas = [`*${tr('Escala de {0}', nomeDoMes(m).toLowerCase())}*${igreja ? ` · ${igreja}` : ''}`];
  for (const c of cultos) {
    linhas.push('', `*${diaCurto(c.data)} · ${nomeDoEvento(c)}*${c.local ? ` (${c.local})` : ''}`);
    const fs = porFuncao(c);
    if (fs.length === 0) linhas.push(tr('Escala ainda não montada'));
    for (const f of fs) linhas.push(`${tr(f.funcao)}: ${f.pessoas.map((p) => primeiro(p.nome)).join(', ')}`);
  }
  if (cultos.length === 0) linhas.push('', tr('Nenhum culto ou ensaio marcado.'));
  if (link) linhas.push('', tr('Confirme sua presença no app: {0}', link));
  return linhas.join('\n');
}
