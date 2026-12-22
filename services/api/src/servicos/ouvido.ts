import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaOuvido } from '@mgb/contratos';
import { fonteDaMusica, montarRodada, nivelDoOuvido } from '../conteudo/ouvido.js';
import { partesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDeOuvido(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}):
  Promise<RodadaOuvido> {
  const fontes = await musicasDosCultos(banco, usuarioId, ({ titulo, tom, letra }) => fonteDaMusica(titulo, tom, letra ? partesNoTom(letra, tom) : null));
  return montarRodada(fontes, semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'ouvido')));
}
