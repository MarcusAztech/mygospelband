import { randomInt } from 'node:crypto';
import type { MusicaDoTreinoRapido, NivelOuvido, RodadaDecorar } from '@mgb/contratos';
import { type MusicaParaDecorar, montarRodadaDeDecorar, trechosDaMusica } from '../conteudo/decorar.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. */
export async function rodadaDeDecorar(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel, ...comecar }: { semente?: number; nivel?: NivelOuvido } & MusicaDoTreinoRapido = {}): Promise<RodadaDecorar> {
  const [musicas, ultimas] = await Promise.all([
    musicasDosCultos(banco, usuarioId, ({ id, titulo, tom, letra, pedida }): MusicaParaDecorar | null => {
      const trechos = letra && trechosDaMusica(titulo, tom, letra);
      return trechos && { id, titulo, tom, trechos, pedida };
    }, comecar),
    ultimasDaPratica(banco, usuarioId, 'decorar'),
  ]);
  return montarRodadaDeDecorar(musicas, semente, nivel ?? nivelDoOuvido(ultimas));
}
