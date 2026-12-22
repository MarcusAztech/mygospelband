import type { NivelOuvido, OuvidoFeito, PraticaLivre, RegistrarPraticaLivre } from '@mgb/contratos';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** Quanto dura uma vez de cada uma, arredondado para o minuto. */
const MINUTOS: Record<PraticaLivre, number> = { ouvido: 5, graus: 1, vozes: 1, ritmo: 4, leitura: 3, tom: 2 };

/** Como cada nível aparece em praticas.aula_id. No ouvido, o normal é o nome que já existia antes dos níveis. */
const COM_NIVEL = {
  ouvido: { 1: 'ouvido-1', 2: 'ouvido', 3: 'ouvido-3' },
  ritmo: { 1: 'ritmo-1', 2: 'ritmo-2', 3: 'ritmo-3' },
  leitura: { 1: 'leitura-1', 2: 'leitura-2', 3: 'leitura-3' },
  tom: { 1: 'tom-1', 2: 'tom-2', 3: 'tom-3' },
} satisfies Partial<Record<PraticaLivre, Record<NivelOuvido, string>>>;
/** Tudo que está em praticas.aula_id sem ser aula. */
export const PRATICAS_LIVRES = [...Object.values(COM_NIVEL).flatMap((n) => Object.values(n)), 'graus', 'vozes'];

/**
 * O tipo vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha.
 * O instrumento fica "outro", porque estas práticas são de todos e não podem mudar o instrumento do treino de hoje.
 */
export async function registrarPraticaLivre(banco: Banco, usuarioId: string, { tipo, nota, nivel = 2 }: RegistrarPraticaLivre): Promise<OuvidoFeito> {
  const minutos = MINUTOS[tipo];
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(praticas).values({
    usuarioId, dia: diaLocal(new Date()), instrumento: 'outro', aulaId: tipo === 'graus' || tipo === 'vozes' ? tipo : COM_NIVEL[tipo][nivel], nota, minutos,
  }));
  return { nota, minutos };
}

/** As duas últimas rodadas da prática, a mais nova primeiro. */
export async function ultimasDaPratica(banco: Banco, usuarioId: string, tipo: keyof typeof COM_NIVEL): Promise<{ nivel: NivelOuvido; nota: number }[]> {
  const nomes = COM_NIVEL[tipo];
  const feitas = await comContexto(banco, { usuarioId }, (tx) => tx.select({ aulaId: praticas.aulaId, nota: praticas.nota }).from(praticas)
    .where(and(eq(praticas.usuarioId, usuarioId), inArray(praticas.aulaId, Object.values(nomes)))).orderBy(desc(praticas.criadoEm)).limit(2));
  return feitas.map(({ aulaId, nota }) => ({ nivel: aulaId === nomes[1] ? 1 : aulaId === nomes[3] ? 3 : 2, nota }));
}
