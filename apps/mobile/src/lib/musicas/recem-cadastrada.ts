import type { Musica } from '@mgb/contratos';

// A música cadastrada no meio da montagem do repertório espera aqui até a tela de trás voltar a aparecer.
let esperando: { igrejaId: string; musica: Musica } | null = null;

export function levarAoRepertorio(igrejaId: string, musica: Musica) {
  esperando = { igrejaId, musica };
}

/** A mesma música, com a versão que acabou de ser guardada no lugar da principal: é ela que vai para este repertório. */
export function comVersaoNova(antes: Musica, depois: Musica): Musica {
  const nova = depois.versoes.find((v) => !antes.versoes.some((a) => a.id === v.id));
  return nova ? { ...depois, versoes: depois.versoes.map((v) => ({ ...v, principal: v.id === nova.id })) } : depois;
}

/** Entrega uma vez só, e só para a igreja certa. */
export function pegarRecemCadastrada(igrejaId: string): Musica | null {
  const musica = esperando?.igrejaId === igrejaId ? esperando.musica : null;
  esperando = null;
  return musica;
}
