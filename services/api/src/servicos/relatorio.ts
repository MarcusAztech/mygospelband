import type { RelatorioEscala } from '@mgb/contratos';
import { and, eq, gte, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, ministerioMembros, usuarios } from '../db/esquema/index.js';

export interface LinhaEscala {
  membroId: string | null;
  funcao: string;
  confirmacao: 'pendente' | 'confirmado' | 'recusado';
  data: Date;
  /** Chamada da liderança; nulo ou ausente = sem chamada. */
  presente?: boolean | null;
}

export interface Pessoa { membroId: string; nome: string; avatar: string | null }

type Contagem = { funcao: string; vezes: number };

function contar(funcoes: string[]): Contagem[] {
  const m = new Map<string, number>();
  for (const f of funcoes) m.set(f, (m.get(f) ?? 0) + 1);
  return [...m].map(([funcao, vezes]) => ({ funcao, vezes }))
    .sort((a, b) => b.vezes - a.vezes || a.funcao.localeCompare(b.funcao, 'pt-BR'));
}

/**
 * Junta as linhas da escala por pessoa. Quem não tocou nenhuma vez entra com zero, para a liderança ver.
 * Ordem: quem tocou mais primeiro; empate pelo nome.
 */
export function resumirEscala(pessoas: Pessoa[], linhas: LinhaEscala[]): Pick<RelatorioEscala, 'pessoas' | 'funcoes' | 'convidados'> {
  const porMembro = new Map<string, LinhaEscala[]>();
  for (const l of linhas) if (l.membroId) porMembro.set(l.membroId, [...(porMembro.get(l.membroId) ?? []), l]);
  const resumo = pessoas.map((p) => {
    const minhas = porMembro.get(p.membroId) ?? [];
    const ultima = minhas.reduce<Date | null>((u, l) => (!u || l.data > u ? l.data : u), null);
    return {
      ...p,
      vezes: minhas.length,
      confirmou: minhas.filter((l) => l.confirmacao === 'confirmado').length,
      recusou: minhas.filter((l) => l.confirmacao === 'recusado').length,
      semResposta: minhas.filter((l) => l.confirmacao === 'pendente').length,
      veio: minhas.filter((l) => l.presente === true).length,
      faltou: minhas.filter((l) => l.presente === false).length,
      funcoes: contar(minhas.map((l) => l.funcao)),
      ultima: ultima?.toISOString() ?? null,
    };
  }).sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'));
  return {
    pessoas: resumo,
    funcoes: contar(linhas.map((l) => l.funcao)),
    convidados: linhas.filter((l) => !l.membroId).length,
  };
}

/**
 * Relatório dos últimos `dias` até agora. Com `ministerioId`, conta só os cultos do ministério e
 * lista só quem participa dele (mais quem tocou nesses cultos). Roda dentro de comContexto da igreja (RLS).
 */
export async function relatorioEscala(tx: Transacao, igrejaId: string, dias: number, agora = new Date(), ministerioId?: string): Promise<RelatorioEscala> {
  const de = new Date(agora.getTime() - dias * 86_400_000);
  const periodo = and(eq(cultos.igrejaId, igrejaId), gte(cultos.data, de), lte(cultos.data, agora),
    ministerioId ? eq(cultos.ministerioId, ministerioId) : undefined);
  const todas = await tx.select({ membroId: membros.id, nome: usuarios.nome, avatar: usuarios.avatar })
    .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(eq(membros.igrejaId, igrejaId));
  const doMinisterio = ministerioId
    ? new Set((await tx.select({ membroId: ministerioMembros.membroId }).from(ministerioMembros)
      .where(eq(ministerioMembros.ministerioId, ministerioId))).map((m) => m.membroId))
    : null;
  const linhas = await tx.select({ membroId: escalas.membroId, funcao: escalas.funcao, confirmacao: escalas.confirmacao, data: cultos.data, presente: escalas.presente })
    .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(periodo, eq(escalas.rascunho, false)));
  const lista = await tx.select({ id: cultos.id }).from(cultos).where(periodo);
  const tocaram = new Set(linhas.map((l) => l.membroId));
  const pessoas = doMinisterio ? todas.filter((p) => doMinisterio.has(p.membroId) || tocaram.has(p.membroId)) : todas;
  return { de: de.toISOString(), ate: agora.toISOString(), cultos: lista.length, ...resumirEscala(pessoas, linhas) };
}
