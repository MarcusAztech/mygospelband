import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaRitmo } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDeRitmo } from '../conteudo/ritmo.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas de ritmo pedem, com a mesma regra do ouvido. */
export async function rodadaDeRitmo(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}):
  Promise<RodadaRitmo> {
  return montarRodadaDeRitmo(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'ritmo')));
}
