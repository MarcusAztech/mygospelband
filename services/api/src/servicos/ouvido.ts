import { randomInt } from 'node:crypto';
import type { RodadaOuvido } from '@mgb/contratos';
import { fonteDaMusica, montarRodada } from '../conteudo/ouvido.js';
import { partesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

export async function rodadaDeOuvido(banco: Banco, usuarioId: string, semente = randomInt(0xffffffff)): Promise<RodadaOuvido> {
  const fontes = await musicasDosCultos(banco, usuarioId, ({ titulo, tom, letra }) => fonteDaMusica(titulo, tom, letra ? partesNoTom(letra, tom) : null));
  return montarRodada(fontes, semente);
}
