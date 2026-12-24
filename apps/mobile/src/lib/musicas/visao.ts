import { tr } from '@/lib/idioma';
import type { ItemEscala } from '@mgb/contratos';

/** O que cada músico vê em Acompanhar. A cifra e os acordes aparecem em graus se a pessoa preferir. */
export const VISOES = ['letra', 'cifra', 'acordes', 'partitura'] as const;
export type Visao = (typeof VISOES)[number];
export const NOME_DA_VISAO: Record<Visao, string> = { letra: tr('Só a letra'), cifra: tr('Letra e acordes'), acordes: tr('Só os acordes'), partitura: tr('Partitura') };

/** Sem escolha, quem está na escala só para cantar vê a letra; os outros veem a cifra. */
export function visaoInicial(escala: Pick<ItemEscala, 'usuarioId' | 'funcao' | 'confirmacao'>[], usuarioId: string | undefined): Visao {
  const minhas = escala.filter((e) => !!usuarioId && e.usuarioId === usuarioId && e.confirmacao !== 'recusado');
  return minhas.length > 0 && minhas.every((e) => e.funcao === 'Voz') ? 'letra' : 'cifra';
}

/** O que dá para mostrar desta música. Sem a partitura escolhida, volta para a cifra. */
export const visaoPossivel = (v: Visao, temPartitura: boolean): Visao => (v === 'partitura' && !temPartitura ? 'cifra' : v);
