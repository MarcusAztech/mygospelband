import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaTonica } from '@mgb/contratos';
import { montarRodadaDeTonica } from '../conteudo/tonica.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

export async function rodadaDeTonica(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaTonica> {
  return montarRodadaDeTonica(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'tonica')));
}
