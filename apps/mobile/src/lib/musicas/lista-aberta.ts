import type { ItemRascunho } from '../repertorio';
import { guardarNaAba, lerDaAba, tirarDaAba } from './guardar-na-aba';

/*
 * A lista que a pessoa mexeu e não salvou, por culto. Sair da tela sem querer não perde o trabalho.
 * Vale só se o repertório salvo ainda é o mesmo de quando ela começou: se outra pessoa mudou, a versão salva manda.
 */
const chave = (cultoId: string) => `lista.${cultoId}`;

export const guardarAberta = (cultoId: string, salvo: string, itens: ItemRascunho[]): void => guardarNaAba(chave(cultoId), { salvo, itens });

export const fecharAberta = (cultoId: string): void => tirarDaAba(chave(cultoId));

export function retomarAberta(cultoId: string, salvo: string): ItemRascunho[] | null {
  const a = lerDaAba<{ salvo: string; itens: ItemRascunho[] }>(chave(cultoId));
  return a?.salvo === salvo ? a.itens : null;
}
