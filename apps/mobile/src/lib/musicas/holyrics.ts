import type { ItemRepertorio, Letra, Musica } from '@mgb/contratos';
import { lerTom } from './chordpro';
import type { CifraDoArquivo } from './cifras-lote';
import { lerBpm, simples } from './dados';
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

const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** O Holyrics costuma pôr uma ficha no primeiro slide: "Título: ...", "Artista: ...". Não é letra. */
const FICHA = /^(?:t[íi]tulo|title|artista|artist|autor(?:es)?|author|tom|key|bpm)\s*:/i;
/** "[Refrão]", "[Refrão][2x]" ou "[Refrão] (2 vezes)" sozinho na linha. */
const PARTE = /^\[([^[\]]+)\]\s*(?:[[(]\s*(?:(\d+)\s*(?:x|vezes)|x\s*(\d+))\s*[\])])?$/i;

function letraDosSlides(slides: string[]): string {
  const limpos = slides.map((s) => s.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)).filter((l) => l.length > 0);
  const primeiro = limpos[0];
  // Uma linha só, como "Tom: ...", pode ser verso.
  if (primeiro?.every((l) => FICHA.test(l)) && (primeiro.length > 1 || /^t[íi]tulo\s*:/i.test(primeiro[0]!))) limpos.shift();
  return limpos.map((linhas) => linhas.map((l) => {
    const p = PARTE.exec(l);
    const vezes = p?.[2] ?? p?.[3];
    return p ? `[${p[1]!.trim()}${vezes ? ` ${vezes}x` : ''}]` : l;
  }).join('\n')).join('\n\n');
}

/** Lê o arquivo que o Holyrics exporta. Nulo quando o texto não é dele. */
export function lerHolyrics(conteudo: string): CifraDoArquivo[] | null {
  const limpo = conteudo.replace(/^\uFEFF/, '').trimStart();
  if (!limpo.startsWith('[') && !limpo.startsWith('{')) return null;
  let lido: unknown;
  // "[Verso]" e "{title: ...}" também começam assim: são cifras comuns.
  try { lido = JSON.parse(limpo); } catch { return null; }
  const musicas = (Array.isArray(lido) ? lido : [lido]) as { title?: unknown; artist?: unknown; author?: unknown; key?: unknown; bpm?: unknown; lyrics?: { paragraphs?: unknown } | null }[];
  return musicas.flatMap((m) => {
    const slides = m?.lyrics?.paragraphs;
    const titulo = texto(m?.title).slice(0, 160);
    if (!Array.isArray(slides) || !titulo) return [];
    const letra = letraDosSlides(slides.map((p: { text?: unknown } | null) => texto(p?.text)));
    if (!letra) return [];
    return [{
      titulo, conteudo: letra, interprete: texto(m.artist).slice(0, 120) || null, soLetra: true,
      autores: [...new Set(texto(m.author).split(/[,;/]/).map((a) => a.trim().slice(0, 120)).filter(Boolean))].slice(0, 10),
      tom: lerTom(texto(m.key)), tomPelosAcordes: false, capotraste: null, bpm: lerBpm(texto(m.bpm)) ?? null, compasso: null,
    }];
  });
}
