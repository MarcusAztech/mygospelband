import { randomInt } from 'node:crypto';
import type { OuvidoFeito, RegistrarOuvido, RodadaOuvido } from '@mgb/contratos';
import { diaLocal } from '../conteudo/dia.js';
import { fonteDaMusica, montarRodada } from '../conteudo/ouvido.js';
import { partesNoTom } from '../conteudo/treino.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha. */
export const PRATICA_OUVIDO = 'ouvido';
const MINUTOS = 5;
export async function rodadaDeOuvido(banco: Banco, usuarioId: string, semente = randomInt(0xffffffff)): Promise<RodadaOuvido> {
  const fontes = await musicasDosCultos(banco, usuarioId, ({ titulo, tom, letra }) => fonteDaMusica(titulo, tom, letra ? partesNoTom(letra, tom) : null));
  return montarRodada(fontes, semente);
}

/** O instrumento fica "outro": ouvido é de todos e não pode mudar o instrumento do treino de hoje. */
export async function registrarOuvido(banco: Banco, usuarioId: string, { nota }: RegistrarOuvido): Promise<OuvidoFeito> {
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(praticas).values({
    usuarioId, dia: diaLocal(new Date()), instrumento: 'outro', aulaId: PRATICA_OUVIDO, nota, minutos: MINUTOS,
  }));
  return { nota, minutos: MINUTOS };
}
