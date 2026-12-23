import { escreverMusica, lerMusica, type MusicaMontada } from './bateria-na-musica';
import { guardarComNome } from './guardar-com-nome';

/** As músicas que a pessoa montou e guardou com nome neste aparelho, sem tela nem armazenamento. */
export interface MusicaGuardada extends MusicaMontada { nome: string }

export const MAXIMO_DE_MUSICAS = 30;

export const guardarMusica = (lista: MusicaGuardada[], nova: MusicaGuardada) => guardarComNome(lista, nova, MAXIMO_DE_MUSICAS);

export const escreverMusicas = (lista: MusicaGuardada[]) => JSON.stringify(lista.map(({ nome, ...musica }) => ({ nome, musica: escreverMusica(musica) })));

export function lerMusicas(texto: string | null): MusicaGuardada[] {
  try {
    const lido: unknown = JSON.parse(texto ?? '[]');
    if (!Array.isArray(lido)) return [];
    return lido.flatMap((g: { nome?: unknown; musica?: unknown } | null) => {
      const musica = typeof g?.musica === 'string' ? lerMusica(g.musica) : null;
      return musica && typeof g!.nome === 'string' ? [{ nome: g!.nome, ...musica }] : [];
    });
  } catch {
    return [];
  }
}
