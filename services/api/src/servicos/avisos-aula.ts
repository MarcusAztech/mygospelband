import type { AvisosDeAulas, MeuAvisoDaAula } from '@mgb/contratos';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { TRILHAS } from '../conteudo/trilhas.js';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { avisosAula } from '../db/esquema/index.js';

const souRevisor = async (tx: Transacao) => (await tx.execute<{ sim: boolean }>(sql`select mgb_sou_revisor() as sim`)).rows[0]!.sim;

/** Falso quando já existe um aviso aberto da mesma pessoa nesta aula. */
export async function avisarErroNaAula(banco: Banco, usuarioId: string, aulaId: string, texto: string): Promise<boolean> {
  const criados = await comContexto(banco, { usuarioId }, (tx) =>
    tx.insert(avisosAula).values({ usuarioId, aulaId, texto }).onConflictDoNothing().returning({ id: avisosAula.id }));
  return criados.length > 0;
}

export async function meuAvisoDaAula(banco: Banco, usuarioId: string, aulaId: string): Promise<MeuAvisoDaAula> {
  const [a] = await comContexto(banco, { usuarioId }, (tx) => tx.select().from(avisosAula)
    .where(and(eq(avisosAula.usuarioId, usuarioId), eq(avisosAula.aulaId, aulaId))).orderBy(desc(avisosAula.criadoEm)).limit(1));
  return { aviso: a ? { texto: a.texto, resolvido: a.resolvidoEm !== null, resposta: a.resposta } : null };
}

/** Os abertos, do mais antigo para o mais novo, sem dizer de quem são. Nulo para quem não revisa. */
export async function avisosDeAulas(banco: Banco, usuarioId: string): Promise<AvisosDeAulas | null> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    if (!await souRevisor(tx)) return null;
    const linhas = await tx.select({ id: avisosAula.id, aulaId: avisosAula.aulaId, texto: avisosAula.texto, criadoEm: avisosAula.criadoEm })
      .from(avisosAula).where(isNull(avisosAula.resolvidoEm)).orderBy(asc(avisosAula.criadoEm)).limit(100);
    return { itens: linhas.map((l) => {
      const trilha = TRILHAS.find((t) => t.modulos.some((m) => m.aulas.some((a) => a.id === l.aulaId)));
      const aula = trilha?.modulos.flatMap((m) => m.aulas).find((a) => a.id === l.aulaId);
      return { ...l, criadoEm: l.criadoEm.toISOString(), aula: aula?.titulo ?? l.aulaId, trilha: trilha?.titulo ?? '' };
    }) };
  });
}

export async function resolverAvisoDaAula(banco: Banco, usuarioId: string, id: string, resposta?: string): Promise<'ok' | 'sem_permissao' | 'nao_encontrado'> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    if (!await souRevisor(tx)) return 'sem_permissao';
    const mudou = await tx.update(avisosAula).set({ resolvidoEm: new Date(), resposta: resposta || null })
      .where(and(eq(avisosAula.id, id), isNull(avisosAula.resolvidoEm))).returning({ id: avisosAula.id });
    return mudou.length ? 'ok' : 'nao_encontrado';
  });
}
