import type { CantarEmVozes, MusicaDoTreinoRapido } from '@mgb/contratos';
import { musicaEmGraus } from '../conteudo/graus.js';
import { caminhoComum, emVozes } from '../conteudo/vozes.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Sem escolher, a primeira música dos cultos. Nulo se a música pedida não está neles. */
export async function cantarEmVozes(banco: Banco, usuarioId: string, { musicaId, cultoId }: MusicaDoTreinoRapido = {}): Promise<CantarEmVozes | null> {
  const todas = await musicasDosCultos(banco, usuarioId, (m) => {
    const emGraus = m.letra && musicaEmGraus(m.titulo, m.tom, m.letra, m.tom);
    return emGraus ? { id: m.id, ...emGraus } : null;
  }, cultoId ? { musicaId, cultoId } : {});
  // A mesma música pública pode estar em duas igrejas da pessoa.
  const musicas = todas.filter((m, i) => todas.findIndex((x) => x.id === m.id) === i);
  const escolhida = musicaId ? musicas.find((m) => m.id === musicaId) : musicas[0];
  if (musicaId && !escolhida) return null;
  const { tom, partes } = escolhida ?? caminhoComum('G');
  return { musicas: musicas.map(({ id, titulo }) => ({ id, titulo })), musicaId: escolhida?.id ?? null, tom, partes: emVozes(partes) };
}
