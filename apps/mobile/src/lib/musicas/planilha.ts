import type { Musica } from '@mgb/contratos';
import { duracaoTexto, NOME_TEMA } from './dados';

/** Aspas quando precisa; e um apóstrofo no que a planilha leria como fórmula (título é texto livre). */
const celula = (v: string) => {
  const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
};

/** CSV com ponto e vírgula e BOM, como o Excel em português espera. */
export const csv = (linhas: string[][]) => `\uFEFF${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;

export const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** O que é da igreja: o que ela cadastrou, a versão que ela fez de uma música pública e o que ela já tocou. */
export const musicasDaPlanilha = (musicas: Musica[]) =>
  musicas.filter((m) => m.camada === 'igreja' || m.versoes.some((v) => v.daIgreja) || !!m.uso?.ultimaVez);

// Título, Artista, Tom, BPM e Link têm os nomes que "Colar a lista" entende: dá para levar de volta para o app.
const COLUNAS = ['Título', 'Artista', 'Tom', 'BPM', 'Link', 'Nome da versão', 'Autores', 'Compasso', 'Duração', 'Outros links', 'Temas', 'Origem', 'Última vez', 'Vezes em 6 meses'];

/** Uma linha por versão, a principal primeiro. Letra e partitura não vão: são de uso interno. */
export function planilhaDasMusicas(musicas: Musica[]): string {
  const linhas = [...musicas].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')).flatMap((m) => {
    const daIgreja = m.versoes.filter((v) => v.daIgreja);
    const versoes = daIgreja.length ? daIgreja : m.versoes;
    return (versoes.length ? versoes : [null]).map((v) => [
      m.titulo, v?.interprete ?? '', v?.tom ?? m.tomOriginal ?? '', String(v?.bpm ?? m.bpm ?? ''), v?.links[0]?.url ?? '',
      v?.nome ?? '', m.autores.join(', '), v?.compasso ?? '', v?.duracaoSegundos ? duracaoTexto(v.duracaoSegundos) : '',
      v?.links.slice(1).map((l) => l.url).join(' ') ?? '', m.temas.map((t) => NOME_TEMA[t as keyof typeof NOME_TEMA] ?? t).join(', '),
      m.origemDeclarada, m.uso?.ultimaVez ? dia(m.uso.ultimaVez) : '', String(m.uso?.vezesRecentes ?? ''),
    ]);
  });
  return csv([COLUNAS, ...linhas]);
}
