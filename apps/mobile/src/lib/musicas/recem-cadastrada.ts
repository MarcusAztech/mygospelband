import type { Musica } from '@mgb/contratos';

// A música cadastrada no meio da montagem do repertório espera aqui até a tela de trás voltar a aparecer.
let esperando: { igrejaId: string; musica: Musica } | null = null;

export function levarAoRepertorio(igrejaId: string, musica: Musica) {
  esperando = { igrejaId, musica };
}

/** Entrega uma vez só, e só para a igreja certa. */
export function pegarRecemCadastrada(igrejaId: string): Musica | null {
  const musica = esperando?.igrejaId === igrejaId ? esperando.musica : null;
  esperando = null;
  return musica;
}
