import { tr } from '@/lib/idioma';
/** Resumo dos primeiros passos de quem está vendo: quantos fez, de quantos, e qual é o próximo. */
export function resumoDosPassos(itens: { titulo: string; feito: boolean }[]) {
  const feitos = itens.filter((p) => p.feito).length;
  const proximo = itens.find((p) => !p.feito)?.titulo ?? null;
  const texto = itens.length === 0 ? '' : feitos === itens.length ? tr('Você fez todos os primeiros passos 🎉') : tr('Você fez {0} de {1}', feitos, itens.length);
  return { feitos, total: itens.length, proximo, terminou: itens.length > 0 && feitos === itens.length, texto };
}

/** Nova ordem ao subir (-1) ou descer (+1) um passo: devolve os pares [id, ordem] que mudam. */
export function trocarOrdem(itens: { id: string }[], id: string, direcao: -1 | 1): [string, number][] {
  const i = itens.findIndex((p) => p.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= itens.length) return [];
  const nova = [...itens];
  [nova[i], nova[j]] = [nova[j]!, nova[i]!];
  return nova.map((p, k) => [p.id, k] as [string, number]).filter(([pid, k]) => pid !== itens[k]?.id);
}
