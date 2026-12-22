import type { RelatorioMusicas } from '@mgb/contratos';

const FUSO = 'America/Sao_Paulo';
export const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO });

export const textoVezes = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`);

/** O que o Tico diz no topo: quanto a igreja repete e se faltam autores para prestar contas. */
export function resumoDoRelatorio(r: RelatorioMusicas): string {
  if (r.musicas.length === 0) return 'Nenhuma música tocada nesse período. Monta o repertório dos cultos que eu vou contando.';
  const partes = [`${r.musicas.length === 1 ? '1 música' : `${r.musicas.length} músicas`} em ${r.cultos === 1 ? '1 culto' : `${r.cultos} cultos`}.`];
  const semAutor = r.musicas.filter((m) => m.autores.length === 0).length;
  if (semAutor > 0) partes.push(`${semAutor === 1 ? '1 está' : `${semAutor} estão`} sem autor. Completa para a lista servir na hora de falar de direitos autorais.`);
  return partes.join(' ');
}

/** Aspas quando precisa; e um apóstrofo no que a planilha leria como fórmula (título é texto livre). */
const celula = (v: string) => {
  const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
};

/** Planilha com ponto e vírgula e BOM, como o Excel em português espera. */
export function planilha(r: RelatorioMusicas): string {
  const linhas = r.musicas.map((m) => [m.titulo, m.autores.join(', '), String(m.vezes), dia(m.ultimaVez), m.ultimoTom ?? '', m.origemDeclarada]);
  return `\uFEFF${[['Música', 'Autores', 'Vezes tocada', 'Última vez', 'Tom', 'Origem'], ...linhas].map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;
}

export const nomeDoArquivo = (r: RelatorioMusicas) => `musicas-tocadas-${r.de.slice(0, 10)}-a-${r.ate.slice(0, 10)}.csv`;
