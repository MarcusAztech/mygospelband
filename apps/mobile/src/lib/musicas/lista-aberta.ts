import type { ItemRascunho } from '../repertorio';

/*
 * A lista que a pessoa mexeu e não salvou, por culto, enquanto o app está aberto. Sair da tela sem querer não perde o trabalho.
 * Vale só se o repertório salvo ainda é o mesmo de quando ela começou: se outra pessoa mudou, a versão salva manda.
 */
const abertas = new Map<string, { salvo: string; itens: ItemRascunho[] }>();

export const guardarAberta = (cultoId: string, salvo: string, itens: ItemRascunho[]): void => { abertas.set(cultoId, { salvo, itens }); };

export const fecharAberta = (cultoId: string): void => { abertas.delete(cultoId); };

export function retomarAberta(cultoId: string, salvo: string): ItemRascunho[] | null {
  const a = abertas.get(cultoId);
  return a?.salvo === salvo ? a.itens : null;
}

/** Ao sair da conta: a próxima pessoa no aparelho não vê a lista da anterior. */
export const esquecerAbertas = (): void => abertas.clear();
