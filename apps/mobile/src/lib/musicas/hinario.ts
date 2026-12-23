import { nomeNoHinario, numeroNoHinario as numeroNaOrigem, type Musica } from '@mgb/contratos';

/** Hinos pelo número do Cantor Cristão, que é como muita igreja os chama. Sem React, para poder testar. */

export const numeroNoHinario = (m: Pick<Musica, 'origemDeclarada'>) => numeroNaOrigem(m.origemDeclarada);

export const textoHinario = (m: Pick<Musica, 'origemDeclarada'>) => {
  const n = numeroNoHinario(m);
  return n ? nomeNoHinario(n) : null;
};

const COM_NOME = /^(?:hino\s+)?(?:c\.?\s?c\.?|cantor crist[ãa]o)\s*[,-]?\s*(?:n[ºo°.]*\s*)?(\d{1,3})$/iu;
const SO_NUMERO = /^(?:hino\s*)?(?:n[ºo°.]*\s*)?(\d{1,3})$/iu;

/** "CC 15" ou "Cantor Cristão nº 15". Um número sem o nome do hinário não conta: pode ser da Harpa. */
export function numeroComHinario(texto: string): number | null {
  const n = Number(COM_NOME.exec(texto.trim())?.[1]);
  return n > 0 ? n : null;
}

/** O que a pessoa digitou na busca é um número de hino? Aqui "hino 15" e "15" também valem, porque ela vê o resultado. */
export function numeroProcurado(busca: string): number | null {
  const n = numeroComHinario(busca) ?? Number(SO_NUMERO.exec(busca.trim())?.[1]);
  return n > 0 ? n : null;
}
