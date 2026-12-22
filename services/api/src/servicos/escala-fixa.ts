import { caiNaRegra, descreverRegraFixa, lerRegraFixa, type EscalaFixa, type Instrumento, type MeusLugaresFixos } from '@mgb/contratos';
import { and, asc, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { escalasFixas, membros, ministerios, usuarios } from '../db/esquema/index.js';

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
