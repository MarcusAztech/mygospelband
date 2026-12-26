import type { Conquista } from '@mgb/contratos';

/** As que a pessoa está mais perto de ganhar. No empate vale a ordem em que o servidor manda, da mais fácil à mais difícil. */
export function proximasConquistas(lista: Conquista[], quantas = 3): Conquista[] {
  const parte = (c: Conquista) => c.atual / c.alvo;
  return lista.filter((c) => !c.ganha).sort((a, b) => parte(b) - parte(a)).slice(0, quantas);
}
