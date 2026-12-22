import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaIntervalos } from '@mgb/contratos';
import { montarRodadaDeIntervalos } from '../conteudo/intervalos.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

export async function rodadaDeIntervalos(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaIntervalos> {
  return montarRodadaDeIntervalos(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'intervalos')));
}
