import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaCompasso } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDeCompasso } from '../conteudo/qual-compasso.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDeCompasso(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaCompasso> {
  return montarRodadaDeCompasso(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'compasso')));
}
