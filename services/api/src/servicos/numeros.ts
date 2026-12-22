import { randomInt } from 'node:crypto';
import type { MusicaDoTreinoRapido, NivelOuvido, RodadaNumeros } from '@mgb/contratos';
import { montarRodadaDeNumeros } from '../conteudo/numeros.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';
import { minhaVoz } from './voz.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDeNumeros(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel, ...comecar }: { semente?: number; nivel?: NivelOuvido } & MusicaDoTreinoRapido = {}): Promise<RodadaNumeros> {
  const [musicas, voz, ultimas] = await Promise.all([
    musicasDosCultos(banco, usuarioId, ({ titulo, tom, pedida }) => ({ musica: titulo, tom, pedida }), comecar),
    comContexto(banco, { usuarioId }, (tx) => minhaVoz(tx, usuarioId)),
    ultimasDaPratica(banco, usuarioId, 'numeros'),
  ]);
  return montarRodadaDeNumeros(musicas, voz, semente, nivel ?? nivelDoOuvido(ultimas));
}
