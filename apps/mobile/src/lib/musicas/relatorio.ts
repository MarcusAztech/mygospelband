import { tr } from '@/lib/idioma';
import type { RelatorioMusicas } from '@mgb/contratos';
import { csv, dia } from './planilha';

export { dia };

export const textoVezes = (n: number) => (n === 1 ? tr('1 vez') : tr('{0} vezes', n));

/** O que o Tico diz no topo: quanto a igreja repete e se faltam autores para prestar contas. */
export function resumoDoRelatorio(r: RelatorioMusicas): string {
  if (r.musicas.length === 0) return tr('Nenhuma música tocada nesse período. Monta o repertório dos cultos que eu vou contando.');
  const partes = [tr('{0} em {1}.', r.musicas.length === 1 ? tr('1 música') : tr('{0} músicas', r.musicas.length), r.cultos === 1 ? tr('1 culto') : tr('{0} cultos', r.cultos))];
  const semAutor = r.musicas.filter((m) => m.autores.length === 0).length;
  if (semAutor > 0) partes.push(tr('{0} sem autor. Completa para a lista servir na hora de falar de direitos autorais.', semAutor === 1 ? tr('1 está') : tr('{0} estão', semAutor)));
  return partes.join(' ');
}

export function planilha(r: RelatorioMusicas): string {
  const linhas = r.musicas.map((m) => [m.titulo, m.autores.join(', '), String(m.vezes), dia(m.ultimaVez), m.ultimoTom ?? '', m.origemDeclarada]);
  return csv([[tr('Música'), tr('Autores'), tr('Vezes tocada'), tr('Última vez'), tr('Tom'), tr('Origem')], ...linhas]);
}

export const nomeDoArquivo = (r: RelatorioMusicas) => `musicas-tocadas-${r.de.slice(0, 10)}-a-${r.ate.slice(0, 10)}.csv`;

export interface AutorTocado { nome: string; vezes: number; titulos: string[] }

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** De quem a igreja mais toca. Música com dois autores conta para os dois; o mesmo nome com outro acento ou maiúscula é um só. */
export function autoresTocados(r: RelatorioMusicas): AutorTocado[] {
  const autores = new Map<string, AutorTocado>();
  for (const m of r.musicas) {
    for (const [chave, nome] of new Map(m.autores.map((a) => [semAcento(a), a.trim()]))) {
      if (!chave) continue;
      const a = autores.get(chave) ?? { nome, vezes: 0, titulos: [] };
      autores.set(chave, { ...a, vezes: a.vezes + m.vezes, titulos: [...a.titulos, m.titulo] });
    }
  }
  return [...autores.values()].sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export const planilhaDosAutores = (r: RelatorioMusicas): string =>
  csv([[tr('Autor'), tr('Vezes tocado'), tr('Músicas')], ...autoresTocados(r).map((a) => [a.nome, String(a.vezes), a.titulos.join(', ')])]);
