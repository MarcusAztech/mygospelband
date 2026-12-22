import { lerLetra, type ParteAndamento } from '@mgb/contratos';
import { simples } from '../musicas/dados';
import { lerNomeDaParte } from '../musicas/mapa-da-cifra';

const chave = (nome: string) => simples(lerNomeDaParte(nome)?.parte ?? nome);

/**
 * Fileiras da cifra (linhas de `lerLetra`) da parte que a banda está tocando. O segundo "Refrão" do mapa procura o
 * segundo da cifra; se ela só escreveu um, volta para ele. Nulo quando a cifra não tem essa parte.
 */
export function fileirasDaParte(conteudo: string, partes: ParteAndamento[], atual: number): number[] | null {
  const nome = partes[atual] && chave(partes[atual].nome);
  if (!nome) return null;
  const blocos: number[][] = [];
  let aberto: number[] | null = null;
  for (const [n, l] of lerLetra(conteudo).entries()) {
    if (l.tipo === 'secao') {
      aberto = chave(l.nome) === nome ? [] : null;
      if (aberto) blocos.push(aberto);
    } else if (l.tipo !== 'vazia') aberto?.push(n);
  }
  // As passadas seguidas ("Refrão 2x") são um lugar só no mapa.
  const vez = partes.slice(0, atual + 1).filter((p) => chave(p.nome) === nome && (p.vez ?? 1) === 1).length;
  const cheios = blocos.slice(0, Math.max(1, vez)).filter((b) => b.length > 0);
  return cheios.at(-1) ?? null;
}
