import { mesDe, type MeuHistoricoEscala } from '@mgb/contratos';
import { and, eq, gte, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros } from '../db/esquema/index.js';
import { itensPorCulto } from './repertorios.js';

type Confirmacao = 'pendente' | 'confirmado' | 'recusado';
export interface MinhaLinha {
  cultoId: string; data: Date; tipo: 'culto' | 'ensaio' | 'evento'; titulo: string | null; local: string | null;
  funcao: string; confirmacao: Confirmacao; presente: boolean | null;
}

/** Meses "AAAA-MM" de `de` até `ate`, inclusive. */
export function mesesEntre(de: Date, ate: Date): string[] {
  const fim = mesDe(ate);
  const meses: string[] = [];
  let [ano, mes] = mesDe(de).split('-').map(Number) as [number, number];
  for (let m = mesDe(de); m <= fim; m = `${ano}-${String(mes).padStart(2, '0')}`) {
    meses.push(m);
    mes += 1;
    if (mes > 12) { mes = 1; ano += 1; }
  }
  return meses;
}

/**
 * Junta as minhas linhas da escala por encontro (duas funções no mesmo culto = um encontro).
 * Recusa conta à parte; as músicas vêm só dos encontros em que não recusei.
 */
export function resumirMeuHistorico(
  linhas: MinhaLinha[], musicasPorCulto: Map<string, { musicaId: string; titulo: string }[]>, de: Date, ate: Date,
): Omit<MeuHistoricoEscala, 'de' | 'ate'> {
  const porCulto = Map.groupBy(linhas, (l) => l.cultoId);
  const encontros = [...porCulto.values()].map((ls) => {
    const c = ls[0]!;
    const confs = ls.map((l) => l.confirmacao);
    const confirmacao: Confirmacao = confs.every((x) => x === 'recusado') ? 'recusado'
      : confs.includes('confirmado') ? 'confirmado' : 'pendente';
    const presente = ls.some((l) => l.presente === true) ? true : ls.some((l) => l.presente === false) ? false : null;
    return {
      cultoId: c.cultoId, data: c.data, tipo: c.tipo, titulo: c.titulo, local: c.local,
      funcoes: [...new Set(ls.filter((l) => l.confirmacao !== 'recusado' || confirmacao === 'recusado').map((l) => l.funcao))],
      confirmacao, presente,
    };
  }).sort((a, b) => b.data.getTime() - a.data.getTime());
  const valeram = encontros.filter((e) => e.confirmacao !== 'recusado');

  const contarFuncoes = new Map<string, number>();
  for (const e of valeram) for (const f of e.funcoes) contarFuncoes.set(f, (contarFuncoes.get(f) ?? 0) + 1);
  const contarMeses = new Map(mesesEntre(de, ate).map((m) => [m, 0]));
  for (const e of valeram) { const m = mesDe(e.data); if (contarMeses.has(m)) contarMeses.set(m, contarMeses.get(m)! + 1); }
  const contarMusicas = new Map<string, { musicaId: string; titulo: string; vezes: number }>();
  for (const e of valeram) {
    for (const m of new Map((musicasPorCulto.get(e.cultoId) ?? []).map((x) => [x.musicaId, x])).values()) {
      const atual = contarMusicas.get(m.musicaId) ?? { musicaId: m.musicaId, titulo: m.titulo, vezes: 0 };
      atual.vezes += 1;
      contarMusicas.set(m.musicaId, atual);
    }
  }
  return {
    vezes: valeram.length,
    recusou: encontros.length - valeram.length,
    veio: encontros.filter((e) => e.presente === true).length,
    faltou: encontros.filter((e) => e.presente === false).length,
    funcoes: [...contarFuncoes].map(([funcao, vezes]) => ({ funcao, vezes }))
      .sort((a, b) => b.vezes - a.vezes || a.funcao.localeCompare(b.funcao, 'pt-BR')),
    porMes: [...contarMeses].map(([mes, vezes]) => ({ mes, vezes })),
    musicas: [...contarMusicas.values()].sort((a, b) => b.vezes - a.vezes || a.titulo.localeCompare(b.titulo, 'pt-BR')).slice(0, 10),
    encontros: encontros.slice(0, 50).map((e) => ({ ...e, data: e.data.toISOString() })),
  };
}

/** Meu histórico nos últimos `dias` até agora. Roda dentro de comContexto da igreja. */
export async function meuHistoricoEscala(tx: Transacao, igrejaId: string, usuarioId: string, dias: number, agora = new Date()): Promise<MeuHistoricoEscala> {
  const de = new Date(agora.getTime() - dias * 86_400_000);
  const [eu] = await tx.select({ id: membros.id }).from(membros)
    .where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  const linhas = !eu ? [] : await tx.select({
    cultoId: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, local: cultos.local,
    funcao: escalas.funcao, confirmacao: escalas.confirmacao, presente: escalas.presente,
  }).from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(escalas.membroId, eu.id), eq(escalas.rascunho, false), gte(cultos.data, de), lte(cultos.data, agora)));
  const cultoIds = [...new Set(linhas.filter((l) => l.confirmacao !== 'recusado').map((l) => l.cultoId))];
  const musicas = cultoIds.length ? await itensPorCulto(tx, cultoIds) : new Map();
  return { de: de.toISOString(), ate: agora.toISOString(), ...resumirMeuHistorico(linhas, musicas, de, agora) };
}
