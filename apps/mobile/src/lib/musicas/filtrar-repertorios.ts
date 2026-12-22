import type { Repertorio } from '@mgb/contratos';
import { dataBonita } from '../datas';
import { simples } from './dados';

/** Com até isto, a lista cabe na tela e a busca só ocuparia espaço. */
export const POUCOS_REPERTORIOS = 5;

/** Procura pelo nome do repertório, pela data do culto ("25/12", "domingo") ou por qualquer música, versão ou artista dele. */
export function filtrarRepertorios(lista: Repertorio[], busca: string): Repertorio[] {
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return lista;
  return lista.filter((r) => {
    const cabeca = simples(`${r.nome} ${r.cultoData ? dataBonita(r.cultoData) : ''}`);
    const musicas = r.itens.map((i) => simples(`${i.titulo} ${i.versao?.nome ?? ''} ${i.versao?.interprete ?? ''}`));
    // As palavras que não são do nome nem da data precisam estar todas na mesma música.
    const resto = palavras.filter((p) => !cabeca.includes(p));
    return resto.length === 0 || musicas.some((m) => resto.every((p) => m.includes(p)));
  });
}
