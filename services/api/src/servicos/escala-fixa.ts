import { caiNaRegra, descreverRegraFixa, indisponivelEm, lerRegraFixa, type EscalaFixa, type Instrumento, type LugaresFixosFora, type MeusLugaresFixos } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, escalasFixas, membros, ministerioMembros, ministerios, usuarios } from '../db/esquema/index.js';

/** Lugar fixo só vale enquanto a pessoa participa do ministério (quem sai ou é tirado deixa de contar). */
const aindaParticipa = and(eq(ministerioMembros.ministerioId, escalasFixas.ministerioId), eq(ministerioMembros.membroId, escalasFixas.membroId));
import { indisponiveisEm } from './indisponivel.js';

/** Lugares fixos do ministério, com o nome da pessoa e a frase da regra. Roda dentro de comContexto. */
export async function escalasFixasDoMinisterio(tx: Transacao, ministerioId: string): Promise<EscalaFixa[]> {
  const linhas = await tx.select({
    id: escalasFixas.id, ministerioId: escalasFixas.ministerioId, membroId: escalasFixas.membroId, nome: usuarios.nome,
    instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia,
  }).from(escalasFixas).innerJoin(ministerioMembros, aindaParticipa)
    .innerJoin(membros, eq(membros.id, escalasFixas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(eq(escalasFixas.ministerioId, ministerioId))
    .orderBy(asc(escalasFixas.criadoEm));
  return linhas.map((l) => {
    const regra = lerRegraFixa(l.recorrencia);
    return { ...l, nome: l.nome ?? 'Alguém', instrumento: l.instrumento as Instrumento, descricao: regra ? descreverRegraFixa(regra) : 'Dia fixo' };
  });
}

/** Quem tem lugar fixo num encontro do ministério nesta data. */
export async function fixosQueCaem(tx: Transacao, ministerioId: string, data: Date): Promise<EscalaFixa[]> {
  return (await escalasFixasDoMinisterio(tx, ministerioId)).filter((f) => {
    const regra = lerRegraFixa(f.recorrencia);
    return !!regra && caiNaRegra(regra, data);
  });
}

/** Os lugares fixos de quem pergunta, nesta igreja. Roda dentro de comContexto. */
export async function meusLugaresFixos(tx: Transacao, igrejaId: string, usuarioId: string): Promise<MeusLugaresFixos['itens']> {
  const linhas = await tx.select({
    id: escalasFixas.id, ministerioId: escalasFixas.ministerioId, ministerio: ministerios.nome,
    instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia,
  }).from(escalasFixas).innerJoin(ministerioMembros, aindaParticipa)
    .innerJoin(membros, eq(membros.id, escalasFixas.membroId))
    .innerJoin(ministerios, eq(ministerios.id, escalasFixas.ministerioId))
    .where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)))
    .orderBy(asc(ministerios.nome), asc(escalasFixas.criadoEm));
  return linhas.map(({ recorrencia, ...l }) => {
    const regra = lerRegraFixa(recorrencia);
    return { ...l, instrumento: l.instrumento as Instrumento, descricao: regra ? descreverRegraFixa(regra) : 'Dia fixo' };
  });
}

/**
 * Encontros já marcados (até `dias` à frente) em que a pessoa tem lugar fixo e que caem na marcação
 * de "não posso" que ela acabou de fazer. Serve para avisar a liderança. Roda dentro de comContexto.
 */
export async function fixosQueAMarcacaoTira(
  tx: Transacao, membroId: string, marcacao: { inicio: Date; fim: Date; recorrencia: string | null }, agora = new Date(), dias = 90,
): Promise<{ ministerioId: string; ministerio: string; instrumento: Instrumento; data: Date }[]> {
  const fixas = await tx.select({ ministerioId: escalasFixas.ministerioId, ministerio: ministerios.nome, instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia })
    .from(escalasFixas).innerJoin(ministerioMembros, aindaParticipa).innerJoin(ministerios, eq(ministerios.id, escalasFixas.ministerioId)).where(eq(escalasFixas.membroId, membroId));
  if (fixas.length === 0) return [];
  const encontros = await tx.select({ ministerioId: cultos.ministerioId, data: cultos.data }).from(cultos)
    .where(and(inArray(cultos.ministerioId, [...new Set(fixas.map((f) => f.ministerioId))]),
      gte(cultos.data, agora), lte(cultos.data, new Date(agora.getTime() + dias * 86_400_000))))
    .orderBy(asc(cultos.data));
  const saida: { ministerioId: string; ministerio: string; instrumento: Instrumento; data: Date }[] = [];
  for (const c of encontros) {
    if (!indisponivelEm(marcacao, c.data)) continue;
    for (const f of fixas) {
      const regra = lerRegraFixa(f.recorrencia);
      if (f.ministerioId === c.ministerioId && regra && caiNaRegra(regra, c.data)) {
        saida.push({ ministerioId: f.ministerioId, ministerio: f.ministerio, instrumento: f.instrumento as Instrumento, data: c.data });
      }
    }
  }
  return saida;
}

const FUNCAO = { teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro' } as const;

/**
 * Para a lista de encontros: quem está escalado no próprio lugar fixo. Devolve (ministerioId, membroId, funcao, data) →
 * descrição da regra ("Todo 1º domingo do mês") ou null. Roda dentro de comContexto.
 */
export async function lugarFixoNaEscala(tx: Transacao, ministerioIds: string[]): Promise<(ministerioId: string | null, membroId: string | null, funcao: string, data: Date) => string | null> {
  if (ministerioIds.length === 0) return () => null;
  const fixas = (await tx.select({ ministerioId: escalasFixas.ministerioId, membroId: escalasFixas.membroId, instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia })
    .from(escalasFixas).innerJoin(ministerioMembros, aindaParticipa).where(inArray(escalasFixas.ministerioId, ministerioIds)))
    .flatMap((f) => { const regra = lerRegraFixa(f.recorrencia); return regra ? [{ ...f, regra }] : []; });
  if (fixas.length === 0) return () => null;
  return (ministerioId, membroId, funcao, data) => {
    const f = fixas.find((x) => x.ministerioId === ministerioId && x.membroId === membroId
      && FUNCAO[x.instrumento as keyof typeof FUNCAO] === funcao && caiNaRegra(x.regra, data));
    return f ? descreverRegraFixa(f.regra) : null;
  };
}

/**
 * Nos encontros dados, quem tem lugar fixo que cai no dia e não está na escala (recusa conta como fora),
 * e por quê: marcou que não pode, ou só não entrou. Roda dentro de comContexto.
 */
export async function fixosForaDosEncontros(
  tx: Transacao, lista: { id: string; data: Date; ministerioId: string | null }[],
): Promise<LugaresFixosFora['itens']> {
  const saida: LugaresFixosFora['itens'] = [];
  for (const c of lista) {
    if (!c.ministerioId) continue;
    const fixos = await fixosQueCaem(tx, c.ministerioId, c.data);
    if (fixos.length === 0) continue;
    const estao = new Set((await tx.select({ membroId: escalas.membroId }).from(escalas)
      .where(and(eq(escalas.cultoId, c.id), ne(escalas.confirmacao, 'recusado')))).map((e) => e.membroId));
    const fora = fixos.filter((f) => !estao.has(f.membroId));
    if (fora.length === 0) continue;
    const naoPodem = await indisponiveisEm(tx, c.data, fora.map((f) => f.membroId));
    for (const f of fora) {
      saida.push({ cultoId: c.id, data: c.data.toISOString(), nome: f.nome, funcao: FUNCAO[f.instrumento as keyof typeof FUNCAO],
        motivo: naoPodem.has(f.membroId) ? 'nao_pode' : 'outro' });
    }
  }
  return saida;
}

/** Os próximos `dias` dias do ministério: quem tem lugar fixo e ainda não está na escala. */
export async function fixosForaDoMinisterio(tx: Transacao, ministerioId: string, agora = new Date(), dias = 60): Promise<LugaresFixosFora['itens']> {
  const lista = await tx.select({ id: cultos.id, data: cultos.data, ministerioId: cultos.ministerioId }).from(cultos)
    .where(and(eq(cultos.ministerioId, ministerioId), gte(cultos.data, agora), lte(cultos.data, new Date(agora.getTime() + dias * 86_400_000))))
    .orderBy(asc(cultos.data));
  return fixosForaDosEncontros(tx, lista);
}
