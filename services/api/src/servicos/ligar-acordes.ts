import type { MusicaDoTreinoRapido, RodadaLigar } from '@mgb/contratos';
import { montarLigacoes, type MusicaParaLigar } from '../conteudo/ligar-acordes.js';
import { acordesNoTom } from '../conteudo/treino.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Trocas de acorde das músicas dos cultos e as notas do baixo que levam de um ao outro. */
export async function rodadaDeLigar(banco: Banco, usuarioId: string, comecar?: MusicaDoTreinoRapido): Promise<RodadaLigar> {
  return montarLigacoes(await musicasDosCultos(banco, usuarioId, (m): MusicaParaLigar | null => {
    const acordes = m.letra && acordesNoTom(m.letra, m.tom);
    return acordes?.length ? { titulo: m.titulo, tom: m.tom, acordes } : null;
  }, comecar));
}
