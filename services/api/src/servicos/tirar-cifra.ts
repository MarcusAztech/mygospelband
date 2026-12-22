import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaCifra } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDeCifra } from '../conteudo/tirar-cifra.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDeCifra(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaCifra> {
  const musicas = await musicasDosCultos(banco, usuarioId, ({ titulo, tom }) => ({ musica: titulo, tom }));
  return montarRodadaDeCifra(musicas, semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'cifra')));
}
