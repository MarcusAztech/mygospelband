import { blocosDaParte, lerLetra, type ParteAndamento } from '@mgb/contratos';

/**
 * Fileiras da cifra (linhas de `lerLetra`) da parte que a banda está tocando. O segundo "Refrão" do mapa procura o
 * segundo da cifra; se ela só escreveu um, volta para ele. Nulo quando a cifra não tem essa parte.
 */
export function fileirasDaParte(conteudo: string, partes: ParteAndamento[], atual: number): number[] | null {
  const blocos: { nome: string; fileiras: number[] }[] = [];
  for (const [n, l] of lerLetra(conteudo).entries()) {
    if (l.tipo === 'secao') blocos.push({ nome: l.nome, fileiras: [] });
    else if (l.tipo !== 'vazia') blocos.at(-1)?.fileiras.push(n);
  }
  const daParte = blocosDaParte(blocos.map((b) => b.nome), partes, atual).map((i) => blocos[i]!.fileiras);
  return daParte.filter((f) => f.length > 0).at(-1) ?? null;
}
