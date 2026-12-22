import type { NivelOuvido, TreinoDePulso } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { type MusicaComBpm, treinoDePulso } from '../conteudo/pulso.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem, com a mesma regra do ouvido. */
export async function verPulso(banco: Banco, usuarioId: string, nivel?: NivelOuvido): Promise<TreinoDePulso> {
  const [ultimas, musicas] = await Promise.all([
    ultimasDaPratica(banco, usuarioId, 'pulso'),
    musicasDosCultos(banco, usuarioId, ({ titulo, bpm, compasso }): MusicaComBpm | null => (bpm ? { titulo, bpm, compasso } : null)),
  ]);
  return treinoDePulso(nivel ?? nivelDoOuvido(ultimas), musicas);
}
