import type { OuvidoFeito, PraticaLivre, RegistrarPraticaLivre } from '@mgb/contratos';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** Quanto dura uma vez de cada uma, arredondado para o minuto. */
const MINUTOS: Record<PraticaLivre, number> = { ouvido: 5, graus: 1, vozes: 1 };

/**
 * O tipo vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha.
 * O instrumento fica "outro", porque estas práticas são de todos e não podem mudar o instrumento do treino de hoje.
 */
export async function registrarPraticaLivre(banco: Banco, usuarioId: string, { tipo, nota }: RegistrarPraticaLivre): Promise<OuvidoFeito> {
  const minutos = MINUTOS[tipo];
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(praticas).values({
    usuarioId, dia: diaLocal(new Date()), instrumento: 'outro', aulaId: tipo, nota, minutos,
  }));
  return { nota, minutos };
}
