import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaTom } from '@mgb/contratos';
import { type MusicaParaMudar, montarRodadaDeTom } from '../conteudo/mudar-tom.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { acordesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { buscarEu } from './consultas.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { ultimasDaPratica } from './pratica-livre.js';

/** Capotraste entra para quem toca violão ou guitarra, e para quem ainda não disse o que toca. */
export async function rodadaDeTom(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaTom> {
  const [{ igrejas }, ultimas, musicas] = await Promise.all([
    buscarEu(banco, usuarioId),
    ultimasDaPratica(banco, usuarioId, 'tom'),
    musicasDosCultos(banco, usuarioId, (m): MusicaParaMudar | null => {
      const acordes = m.letra && acordesNoTom(m.letra, m.tom);
      return acordes?.length ? { titulo: m.titulo, tom: m.tom, acordes } : null;
    }),
  ]);
  const tocados = igrejas.flatMap((i) => i.instrumentos);
  const capo = !tocados.length || tocados.includes('violao') || tocados.includes('guitarra');
  return montarRodadaDeTom(semente, nivel ?? nivelDoOuvido(ultimas), { capo, musicas });
}
