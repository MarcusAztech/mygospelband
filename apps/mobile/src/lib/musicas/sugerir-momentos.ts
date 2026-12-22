import type { Musica, Tema } from '@mgb/contratos';
import { epocaDe } from './epoca';
import { SO_NA_EPOCA, sugerirLista, type Escolhida } from './sugerir-lista';

/** Sugere uma música para cada momento do culto, na ordem em que a igreja faz. */

export interface NoMomento { momento: Tema; /** Nulo quando a igreja não tem música livre para ele. */ escolhida: Escolhida | null }
export const MAXIMO_MOMENTOS = 10;

interface Pedido {
  data: Date;
  momentos: Tema[];
  /** Já estão na lista da pessoa: ficam, e cada uma ocupa um momento em que serve. */
  jaTem: string[];
  vez: number;
}

/** Os momentos que as músicas da pessoa ainda não cobrem. */
function faltando(lista: Musica[], { momentos, jaTem }: Pedido): Tema[] {
  const livres = [...momentos];
  for (const id of jaTem) {
    const temas: string[] = lista.find((m) => m.id === id)?.temas ?? [];
    const n = livres.findIndex((t) => temas.includes(t));
    if (n >= 0) livres.splice(n, 1);
  }
  return livres;
}

export function sugerirPelosMomentos(lista: Musica[], p: Pedido): NoMomento[] {
  const epoca = epocaDe(p.data)?.tema;
  // Celebração de Natal só entra no Natal, ou quando a igreja pede o momento "Natal".
  const serve = (m: Musica, momento: Tema) => m.temas.includes(momento) && m.temas.every((t) => !SO_NA_EPOCA.includes(t) || t === momento || t === epoca);
  const vagas = faltando(lista, p).map((momento, ordem) => ({ momento, ordem, possiveis: lista.filter((m) => serve(m, momento)) }));
  const usadas = [...p.jaTem];
  return [...vagas]
    // O momento com menos músicas escolhe primeiro: senão outro poderia levar a única que ele tem.
    .sort((a, b) => a.possiveis.length - b.possiveis.length || a.ordem - b.ordem)
    .map(({ momento, ordem, possiveis }) => {
      const [escolhida] = sugerirLista(possiveis, { data: p.data, quantas: usadas.length + 1, tema: momento, jaTem: usadas, vez: p.vez });
      if (escolhida) usadas.push(escolhida.musica.id);
      return { momento, ordem, escolhida: escolhida ?? null };
    })
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ momento, escolhida }) => ({ momento, escolhida }));
}

/** Lê o que ficou guardado no aparelho. Tema que não existe mais sai. */
export function lerMomentos(texto: string | null, temas: readonly Tema[]): Tema[] {
  return (texto ?? '').split(',').filter((t): t is Tema => (temas as readonly string[]).includes(t)).slice(0, MAXIMO_MOMENTOS);
}
