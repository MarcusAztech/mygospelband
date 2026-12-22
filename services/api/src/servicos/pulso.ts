import type { MusicaDoTreinoRapido, NivelOuvido, TreinoDePulso } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { treinoDePulso } from '../conteudo/pulso.js';
import type { Banco } from '../db/cliente.js';
import { musicasComAndamento } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem, com a mesma regra do ouvido. */
export async function verPulso(banco: Banco, usuarioId: string, { nivel, ...comecar }: { nivel?: NivelOuvido } & MusicaDoTreinoRapido = {}): Promise<TreinoDePulso> {
  const [ultimas, musicas] = await Promise.all([
    ultimasDaPratica(banco, usuarioId, 'pulso'),
    musicasComAndamento(banco, usuarioId, comecar),
  ]);
  return treinoDePulso(nivel ?? nivelDoOuvido(ultimas), musicas);
}
