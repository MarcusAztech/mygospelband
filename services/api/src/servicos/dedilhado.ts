import type { MusicaDoTreinoRapido, TreinoDeDedilhado } from '@mgb/contratos';
import { montarDedilhado, type MusicaParaDedilhar } from '../conteudo/dedilhado.js';
import { acordesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Os desenhos da mão direita e os acordes das músicas dos cultos para treiná-los. */
export async function verDedilhado(banco: Banco, usuarioId: string, comecar?: MusicaDoTreinoRapido): Promise<TreinoDeDedilhado> {
  return montarDedilhado(await musicasDosCultos(banco, usuarioId, (m): MusicaParaDedilhar | null => {
    const acordes = m.letra && acordesNoTom(m.letra, m.tom);
    return acordes?.length ? { titulo: m.titulo, compasso: m.compasso, acordes } : null;
  }, comecar));
}
