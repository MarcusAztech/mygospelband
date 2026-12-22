import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaFrases } from '@mgb/contratos';
import { montarRodadaDeFrases } from '../conteudo/frases.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

export async function rodadaDeFrases(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaFrases> {
  return montarRodadaDeFrases(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'frases')));
}
