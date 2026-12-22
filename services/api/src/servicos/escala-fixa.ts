import { caiNaRegra, descreverRegraFixa, indisponivelEm, lerRegraFixa, type EscalaFixa, type Instrumento, type MeusLugaresFixos } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalasFixas, membros, ministerios, usuarios } from '../db/esquema/index.js';

/** Lugares fixos do ministério, com o nome da pessoa e a frase da regra. Roda dentro de comContexto. */
export async function escalasFixasDoMinisterio(tx: Transacao, ministerioId: string): Promise<EscalaFixa[]> {
  const linhas = await tx.select({
    id: escalasFixas.id, ministerioId: escalasFixas.ministerioId, membroId: escalasFixas.membroId, nome: usuarios.nome,
    instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia,
  }).from(escalasFixas)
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
  }).from(escalasFixas)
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
    .from(escalasFixas).innerJoin(ministerios, eq(ministerios.id, escalasFixas.ministerioId)).where(eq(escalasFixas.membroId, membroId));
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
    .from(escalasFixas).where(inArray(escalasFixas.ministerioId, ministerioIds)))
    .flatMap((f) => { const regra = lerRegraFixa(f.recorrencia); return regra ? [{ ...f, regra }] : []; });
  if (fixas.length === 0) return () => null;
  return (ministerioId, membroId, funcao, data) => {
    const f = fixas.find((x) => x.ministerioId === ministerioId && x.membroId === membroId
      && FUNCAO[x.instrumento as keyof typeof FUNCAO] === funcao && caiNaRegra(x.regra, data));
    return f ? descreverRegraFixa(f.regra) : null;
  };
}
