import { ehMinistro, type ItemEscala, type Musica, type ParteMapa } from '@mgb/contratos';
import { INSTRUMENTO_DA_FUNCAO } from '../ministerio/cores';
import { mudarItem } from './arranjo';
import { aoMudarQuemCanta, tomDaPessoa, type Cantor } from './versao-de-quem-canta';

/** Divide as músicas ainda sem dono entre quem canta no encontro. Sem IA e sem React. */

/** `nome` é o primeiro, para mostrar; o completo acha a versão da pessoa. */
export interface Voz { id: string; nome: string; completo: string }
export const cantor = (v: Voz): Cantor => ({ id: v.id, nome: v.completo });

/** Quem está na escala para cantar, uma vez cada um. Quem recusou, quem é de fora e quem só aprende não entram. */
export function vozesDaEscala(escala: Pick<ItemEscala, 'membroId' | 'nome' | 'funcao' | 'confirmacao' | 'aprendiz'>[]): Voz[] {
  const vozes = new Map<string, Voz>();
  for (const e of escala) {
    if (!e.membroId || e.confirmacao === 'recusado' || e.aprendiz) continue;
    if (INSTRUMENTO_DA_FUNCAO[e.funcao] === 'voz' || ehMinistro(e.funcao)) vozes.set(e.membroId, { id: e.membroId, nome: e.nome.split(' ')[0]!, completo: e.nome });
  }
  return [...vozes.values()];
}

interface Item { musicaId: string; versaoId: string | null; cantaId: string | null; tom: string; arranjo: ParteMapa[] | null }

/**
 * Quem já cantou a música ou tem versão própria fica com ela, na sua versão e no seu tom. As outras vão para quem tem menos,
 * de preferência sem a mesma pessoa em duas seguidas. O que já tem dono não muda.
 */
export function dividirVozes<T extends Item>(itens: T[], musicas: Map<string, Pick<Musica, 'tons' | 'versoes' | 'tomOriginal'>>, vozes: Voz[]): T[] {
  if (vozes.length === 0) return itens;
  const lista = [...itens];
  const cabem = Math.ceil(lista.length / vozes.length);
  const quantas = (id: string) => lista.filter((i) => i.cantaId === id).length;
  const tomDe = (i: Item, v: Voz) => tomDaPessoa(musicas.get(i.musicaId), cantor(v));
  const vizinha = (n: number, id: string) => (lista[n - 1]?.cantaId === id ? 1 : 0) + (lista[n + 1]?.cantaId === id ? 1 : 0);
  const dar = (n: number, candidatas: Voz[]) => {
    const [voz] = [...candidatas].sort((a, b) => quantas(a.id) - quantas(b.id) || vizinha(n, a.id) - vizinha(n, b.id));
    if (voz) lista[n] = mudarItem<T>(lista[n]!, { cantaId: voz.id, ...aoMudarQuemCanta(lista[n]!, musicas.get(lista[n]!.musicaId), null, cantor(voz)) } as Partial<T>);
  };
  const semDono = (f: (i: T, n: number) => void) => lista.forEach((i, n) => { if (!i.cantaId) f(i, n); });
  semDono((i, n) => dar(n, vozes.filter((v) => tomDe(i, v) && quantas(v.id) < cabem)));
  semDono((_, n) => dar(n, vozes));
  return lista;
}
