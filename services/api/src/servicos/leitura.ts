import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaLeitura } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDeLeitura } from '../conteudo/leitura.js';
import type { Banco } from '../db/cliente.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas de leitura pedem, com a mesma regra do ouvido. */
export async function rodadaDeLeitura(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}):
  Promise<RodadaLeitura> {
  return montarRodadaDeLeitura(semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'leitura')));
}
