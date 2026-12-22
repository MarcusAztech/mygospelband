import type { NivelOuvido, OuvidoFeito, PraticaLivre, RegistrarPraticaLivre } from '@mgb/contratos';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** Quanto dura uma vez de cada uma, arredondado para o minuto. */
const MINUTOS: Record<PraticaLivre, number> = { ouvido: 5, graus: 1, vozes: 1 };

/** Como cada nível do ouvido aparece em praticas.aula_id. O normal é o nome que já existia antes dos níveis. */
const OUVIDO: Record<NivelOuvido, string> = { 1: 'ouvido-1', 2: 'ouvido', 3: 'ouvido-3' };
/** Tudo que está em praticas.aula_id sem ser aula. */
export const PRATICAS_LIVRES = [...Object.values(OUVIDO), 'graus', 'vozes'];

/**
 * O tipo vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha.
 * O instrumento fica "outro", porque estas práticas são de todos e não podem mudar o instrumento do treino de hoje.
 */
export async function registrarPraticaLivre(banco: Banco, usuarioId: string, { tipo, nota, nivel = 2 }: RegistrarPraticaLivre): Promise<OuvidoFeito> {
  const minutos = MINUTOS[tipo];
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(praticas).values({
    usuarioId, dia: diaLocal(new Date()), instrumento: 'outro', aulaId: tipo === 'ouvido' ? OUVIDO[nivel] : tipo, nota, minutos,
  }));
  return { nota, minutos };
}

/** As duas últimas rodadas de ouvido, a mais nova primeiro. */
export async function ultimasDeOuvido(banco: Banco, usuarioId: string): Promise<{ nivel: NivelOuvido; nota: number }[]> {
  const feitas = await comContexto(banco, { usuarioId }, (tx) => tx.select({ aulaId: praticas.aulaId, nota: praticas.nota }).from(praticas)
    .where(and(eq(praticas.usuarioId, usuarioId), inArray(praticas.aulaId, Object.values(OUVIDO)))).orderBy(desc(praticas.criadoEm)).limit(2));
  return feitas.map(({ aulaId, nota }) => ({ nivel: aulaId === OUVIDO[1] ? 1 : aulaId === OUVIDO[3] ? 3 : 2, nota }));
}
