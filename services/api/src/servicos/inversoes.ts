import type { MusicaDoTreinoRapido, RodadaInversoes } from '@mgb/contratos';
import { montarInversoes, type MusicaParaInverter } from '../conteudo/inversoes.js';
import { acordesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Trocas de acorde das músicas dos cultos, cada uma com a posição mais perto da mão. */
export async function rodadaDeInversoes(banco: Banco, usuarioId: string, comecar?: MusicaDoTreinoRapido): Promise<RodadaInversoes> {
  return montarInversoes(await musicasDosCultos(banco, usuarioId, (m): MusicaParaInverter | null => {
    const acordes = m.letra && acordesNoTom(m.letra, m.tom);
    return acordes?.length ? { titulo: m.titulo, acordes } : null;
  }, comecar));
}
