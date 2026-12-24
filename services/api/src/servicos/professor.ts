import type { PerguntarAoProfessor, RespostaDoProfessor, SituacaoProfessor } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { instrucoesDoProfessor } from '../conteudo/professor.js';
import { traduzir } from '../idioma/index.js';
import { TRILHAS } from '../conteudo/trilhas.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { professorUsos } from '../db/esquema/index.js';
import { acessoAoProfessor } from './consentimento.js';
import { buscarProgresso } from './ensino.js';
import type { ProfessorIA } from './professor-ia.js';

export interface Professor {
  ia: ProfessorIA;
  /** Perguntas por pessoa a cada dia. */
  porDia: number;
  /** Perguntas de todo o app no mês: é o que segura a conta. */
  porMes: number;
}

const SEM_RESPOSTA = 'Com essa pergunta eu não consigo ajudar. Tente perguntar de outro jeito, ou sobre a aula, o seu instrumento ou a banda.';

const contar = (hoje: string) => sql`select minhas_hoje, todas_no_mes from mgb_professor_uso(${hoje}::date)`;
const restantes = (p: Professor, uso: { minhas_hoje: number; todas_no_mes: number }) =>
  Math.max(0, Math.min(p.porDia - uso.minhas_hoje, p.porMes - uso.todas_no_mes));

export async function situacaoDoProfessor(banco: Banco, usuarioId: string, professor: Professor | null): Promise<SituacaoProfessor> {
  const { acesso } = await acessoAoProfessor(banco, usuarioId);
  if (!professor) return { ligado: false, porDia: 0, restantesHoje: 0, acesso };
  const { rows } = await comContexto(banco, { usuarioId }, (tx) => tx.execute<{ minhas_hoje: number; todas_no_mes: number }>(contar(diaLocal(new Date()))));
  return { ligado: true, porDia: professor.porDia, restantesHoje: restantes(professor, rows[0]!), acesso };
}

/** A vaga é reservada antes de chamar a IA, com uma trava: perguntas ao mesmo tempo não passam do limite. */
async function reservar(banco: Banco, usuarioId: string, professor: Professor) {
  const dia = diaLocal(new Date());
  return comContexto(banco, { usuarioId }, async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('professor_usos'))`);
    const uso = (await tx.execute<{ minhas_hoje: number; todas_no_mes: number }>(contar(dia))).rows[0]!;
    if (uso.todas_no_mes >= professor.porMes) return 'limite_do_mes' as const;
    if (uso.minhas_hoje >= professor.porDia) return 'limite_do_dia' as const;
    const [linha] = await tx.insert(professorUsos).values({ usuarioId, dia }).returning({ id: professorUsos.id });
    return { id: linha!.id, restantesHoje: restantes(professor, uso) - 1 };
  });
}

/** Se a IA não responder, a vaga volta e o erro sobe para a rota. */
export async function perguntarAoProfessor(
  banco: Banco, usuarioId: string, professor: Professor, { pergunta, aulaId, anteriores = [] }: PerguntarAoProfessor, idioma?: string,
): Promise<RespostaDoProfessor | 'limite_do_dia' | 'limite_do_mes' | 'falta_idade' | 'falta_responsavel'> {
  const { acesso, menor } = await acessoAoProfessor(banco, usuarioId);
  if (acesso !== 'liberado') return acesso;
  const vaga = await reservar(banco, usuarioId, professor);
  if (typeof vaga === 'string') return vaga;
  const daVaga = eq(professorUsos.id, vaga.id);
  try {
    const instrucoes = instrucoesDoProfessor(aulaId ? await contextoDaAula(banco, usuarioId, aulaId) : undefined, menor, idioma);
    const { texto, tokensEntrada, tokensSaida } = await professor.ia.perguntar({ instrucoes, anteriores, pergunta });
    await comContexto(banco, { usuarioId }, (tx) => tx.update(professorUsos).set({ tokensEntrada, tokensSaida }).where(daVaga));
    return { resposta: texto ?? traduzir(SEM_RESPOSTA, idioma), restantesHoje: vaga.restantesHoje };
  } catch (erro) {
    await comContexto(banco, { usuarioId }, (tx) => tx.delete(professorUsos).where(daVaga));
    throw erro;
  }
}

async function contextoDaAula(banco: Banco, usuarioId: string, aulaId: string) {
  const { aulas, niveis } = await buscarProgresso(banco, usuarioId);
  const trilha = TRILHAS.find((t) => t.modulos.some((m) => m.aulas.some((a) => a.id === aulaId)));
  return {
    aulaId,
    nivel: niveis.find((n) => n.instrumento === trilha?.instrumento)?.nivel,
    melhorNota: aulas.find((a) => a.aulaId === aulaId)?.melhorNota,
  };
}
