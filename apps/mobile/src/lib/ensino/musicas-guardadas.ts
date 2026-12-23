import { escreverMusica, lerMusica, type MusicaMontada } from './bateria-na-musica';

/** As músicas que a pessoa montou e guardou com nome neste aparelho, sem tela nem armazenamento. */
export interface MusicaGuardada extends MusicaMontada { nome: string }

export const MAXIMO_DE_MUSICAS = 30;

const igual = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR');

/** A nova vai para o começo, no lugar da que tinha o mesmo nome. Nulo sem nome ou com a lista cheia: apagar é escolha da pessoa. */
export function guardarMusica(lista: MusicaGuardada[], nova: MusicaGuardada): MusicaGuardada[] | null {
  const nome = nova.nome.trim();
  const outras = lista.filter((m) => !igual(m.nome, nome));
  return nome && outras.length < MAXIMO_DE_MUSICAS ? [{ ...nova, nome }, ...outras] : null;
}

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
