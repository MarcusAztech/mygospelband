import { InstrumentoEnsino, NOTA_PARA_CONCLUIR, type AulaAberta, type EnviarResultado, type Progresso, type ProgressoAula } from '@mgb/contratos';
import { and, eq, sql } from 'drizzle-orm';
import { buscarAula, TRILHAS } from '../conteudo/trilhas.js';
import { treinoDaAula } from '../conteudo/treino-da-aula.js';
import { diaLocal, proximaRevisao } from '../conteudo/dia.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticaDoEnvio, quandoFoi } from './envio.js';
import { nivelamentos, perfisMusicais, praticas, progressoAulas } from '../db/esquema/index.js';

/** Consultas de ensino usadas pela API REST e pelo MCP. */

export function abrirAula(aulaId: string): AulaAberta | null {
  const aula = buscarAula(aulaId);
  return aula ? { ...aula, treino: treinoDaAula(aulaId) } : null;
}

const DO_PROGRESSO = {
  aulaId: progressoAulas.aulaId, melhorNota: progressoAulas.melhorNota, tentativas: progressoAulas.tentativas, concluida: progressoAulas.concluida,
};

export async function buscarProgresso(banco: Banco, usuarioId: string): Promise<Progresso> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const aulas = await tx.select(DO_PROGRESSO).from(progressoAulas).where(eq(progressoAulas.usuarioId, usuarioId)).orderBy(progressoAulas.aulaId);
    const perfis = await tx.select({ instrumento: perfisMusicais.instrumento, nivel: perfisMusicais.nivel })
      .from(perfisMusicais).where(eq(perfisMusicais.usuarioId, usuarioId));
    // O perfil também aceita "outro", que não tem trilha.
    const niveis = perfis.flatMap(({ instrumento, nivel }) => {
      const comTrilha = InstrumentoEnsino.safeParse(instrumento);
      return comTrilha.success ? [{ instrumento: comTrilha.data, nivel }] : [];
    });
    return { aulas, niveis };
  });
}

/**
 * Guarda a melhor nota da aula, conclui com 70 ou mais (e nunca "desconclui"), marca a próxima revisão e conta a prática do dia.
 * Na revisão rápida, a nota é de um exercício só: não mexe na melhor nota. Nulo se a aula ainda não estava concluída.
 */
export async function registrarResultado(banco: Banco, usuarioId: string, aulaId: string, { nota, avaliacoes = [], refeitos, soRevisao, envioId, feitoEm }: EnviarResultado): Promise<ProgressoAula | null> {
  const { minutos, exercicios } = buscarAula(aulaId)!;
  const parte = Math.min(1, (refeitos ?? exercicios.length) / exercicios.length);
  const concluiu = nota >= NOTA_PARA_CONCLUIR;
  const quando = quandoFoi(feitoEm);
  const hoje = diaLocal(quando);
  return comContexto(banco, { usuarioId }, async (tx) => {
    if (await praticaDoEnvio(tx, usuarioId, envioId)) {
      const [ja] = await tx.select(DO_PROGRESSO).from(progressoAulas).where(and(eq(progressoAulas.usuarioId, usuarioId), eq(progressoAulas.aulaId, aulaId)));
      if (ja) return ja;
    }
    const [antes] = await tx.select({ concluida: progressoAulas.concluida, intervaloDias: progressoAulas.intervaloDias, revisarEm: progressoAulas.revisarEm }).from(progressoAulas)
      .where(and(eq(progressoAulas.usuarioId, usuarioId), eq(progressoAulas.aulaId, aulaId))).for('update');
    if (soRevisao && !antes?.concluida) return null;
    const revisao = proximaRevisao(antes ?? { intervaloDias: null, revisarEm: null }, { nota, hoje });
    await tx.insert(praticas).values({
      usuarioId, envioId, criadoEm: quando, dia: hoje, aulaId, nota, avaliacoes, minutos: Math.ceil(minutos * parte),
      instrumento: TRILHAS.find((t) => t.modulos.some((m) => m.aulas.some((a) => a.id === aulaId)))!.instrumento,
      revisao: !!antes?.revisarEm && antes.revisarEm <= hoje,
    });
    if (soRevisao) {
      const [revista] = await tx.update(progressoAulas).set(revisao).where(and(eq(progressoAulas.usuarioId, usuarioId), eq(progressoAulas.aulaId, aulaId))).returning(DO_PROGRESSO);
      return revista!;
    }
    const [linha] = await tx.insert(progressoAulas)
      .values({ usuarioId, aulaId, melhorNota: nota, concluida: concluiu, concluidaEm: concluiu ? quando : null, ...revisao })
      .onConflictDoUpdate({
        target: [progressoAulas.usuarioId, progressoAulas.aulaId],
        set: {
          ...revisao,
          melhorNota: sql`greatest(${progressoAulas.melhorNota}, ${nota})`,
          tentativas: sql`${progressoAulas.tentativas} + 1`,
          concluida: sql`${progressoAulas.concluida} or ${concluiu}`,
          concluidaEm: sql`coalesce(${progressoAulas.concluidaEm}, ${concluiu ? sql`now()` : sql`null`})`,
        },
      })
      .returning(DO_PROGRESSO);
    if (concluiu) await tx.execute(sql`select mgb_aula_indicada_feita(${aulaId})`);
    return linha!;
  });
}

export async function salvarNivelamento(banco: Banco, usuarioId: string, instrumento: InstrumentoEnsino,
  respostas: Record<string, unknown>, nivel: number) {
  await comContexto(banco, { usuarioId }, async (tx) => {
    await tx.insert(nivelamentos).values({ usuarioId, instrumento, respostas, nivelSugerido: nivel });
    const [perfil] = await tx.select({ id: perfisMusicais.id }).from(perfisMusicais)
      .where(and(eq(perfisMusicais.usuarioId, usuarioId), eq(perfisMusicais.instrumento, instrumento)));
    if (perfil) await tx.update(perfisMusicais).set({ nivel }).where(eq(perfisMusicais.id, perfil.id));
    else await tx.insert(perfisMusicais).values({ usuarioId, instrumento, nivel });
  });
}
