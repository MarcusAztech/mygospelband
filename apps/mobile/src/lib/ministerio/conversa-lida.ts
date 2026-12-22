import { armazenamento } from '../armazenamento';

/** "Lida até" de cada conversa fica no aparelho (não vale a pena um vai e volta ao servidor por isso). */
const chave = (ministerioId: string) => `mgb.conversa.${ministerioId}`;

export const lidaAte = (ministerioId: string) => armazenamento.ler(chave(ministerioId)).catch(() => null);
export const marcarLida = (ministerioId: string, quando: string) => armazenamento.gravar(chave(ministerioId), quando).catch(() => undefined);
