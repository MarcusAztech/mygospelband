import { randomInt } from 'node:crypto';
import type { MusicaDoTreinoRapido, NivelOuvido, RodadaPuxar } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDePuxar } from '../conteudo/puxar.js';
import type { Banco } from '../db/cliente.js';
import { musicasComAndamento } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDePuxar(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel, ...comecar }: { semente?: number; nivel?: NivelOuvido } & MusicaDoTreinoRapido = {}): Promise<RodadaPuxar> {
  const musicas = await musicasComAndamento(banco, usuarioId, comecar);
  return montarRodadaDePuxar(musicas, semente, nivel ?? nivelDoOuvido(await ultimasDaPratica(banco, usuarioId, 'puxar')));
}
