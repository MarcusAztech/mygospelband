import type { ItemRepertorio, Letra, Musica } from '@mgb/contratos';
import { simples } from './dados';
import { telasDaLetra } from './telao';

/**
 * Arquivo que o Holyrics lê em Músicas > Importar > Outros > "Holyrics File JSON".
 * O formato não tem documentação oficial: só entram os campos vistos em arquivos que ele mesmo lê ou grava.
 */
interface MusicaDoHolyrics {
  title: string; artist?: string; author?: string; key?: string; bpm?: number;
  /** Um parágrafo por slide. */
  lyrics: { paragraphs: { text: string }[] };
}

function montar(m: { titulo: string; interprete: string | null; autores: string[]; tom: string | null; bpm: number | null; conteudo: string }): MusicaDoHolyrics[] {
  const paragraphs = telasDaLetra(m.conteudo).map((t) => ({ text: t.linhas.join('\n') }));
  if (paragraphs.length === 0) return [];
  return [{
    title: m.titulo,
    ...(m.interprete ? { artist: m.interprete } : {}),
    ...(m.autores.length > 0 ? { author: m.autores.join(', ') } : {}),
    ...(m.tom ? { key: m.tom } : {}),
    ...(m.bpm ? { bpm: m.bpm } : {}),
    lyrics: { paragraphs },
  }];
}

/** Versões com a mesma letra, como a mesma música em dois tons, viram uma só: quem projeta não vê diferença. */
function semRepetir(musicas: MusicaDoHolyrics[]): MusicaDoHolyrics[] {
  const vistas = new Set<string>();
  return musicas.filter((m) => {
    const chave = simples([m.title, ...m.lyrics.paragraphs.map((p) => p.text)].join('\n'));
    return !vistas.has(chave) && !!vistas.add(chave);
  });
}

/** As letras do culto, na ordem do repertório. */
export const holyricsDoCulto = (repertorio: ItemRepertorio[], letras: Letra[]): MusicaDoHolyrics[] =>
  semRepetir([...repertorio].sort((a, b) => a.ordem - b.ordem).flatMap((r) => {
    const conteudo = letras.find((l) => l.versaoId === r.versao?.id)?.conteudo;
    return r.versao && conteudo ? montar({ titulo: r.titulo, interprete: r.versao.interprete, autores: [], tom: r.tom ?? r.versao.tom, bpm: r.versao.bpm, conteudo }) : [];
  }));

/** Todas as letras da igreja, por ordem de nome. */
export function holyricsDaIgreja(musicas: Musica[], letras: Letra[]): MusicaDoHolyrics[] {
  const porVersao = new Map(letras.map((l) => [l.versaoId, l.conteudo]));
  return semRepetir([...musicas].sort((a, b) => simples(a.titulo).localeCompare(simples(b.titulo))).flatMap((m) => m.versoes.flatMap((v) => {
    const conteudo = porVersao.get(v.id);
    return conteudo ? montar({ titulo: m.titulo, interprete: v.interprete, autores: m.autores, tom: v.tom, bpm: v.bpm, conteudo }) : [];
  })));
}
