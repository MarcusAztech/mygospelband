import { ehAcorde, lerLetra, Tom } from '@mgb/contratos';

/** ChordPro: o formato de cifra em texto que OnSong, SongBook Pro, OpenSong e outros programas abrem e gravam. */
export interface CifraLida { conteudo: string; tom: string | null; capotraste: number | null }

const DIRETIVA = /^\s*\{\s*([a-z_]+)\s*(?:[:\s]\s*(.*?))?\s*\}\s*$/i;
const CONHECIDAS = /^\s*\{\s*(?:title|t|subtitle|st|artist|composer|lyricist|key|capo|tempo|time|meta|comment|c|ci|cb|chorus|(?:start|end)_of_\w+|so[a-z]|eo[a-z])\s*[:}\s]/im;

export const ehChordPro = (texto: string) => CONHECIDAS.test(texto);

const PARTES: Record<string, string> = {
  soc: 'Refrão', start_of_chorus: 'Refrão', sov: 'Verso', start_of_verse: 'Verso', sob: 'Ponte', start_of_bridge: 'Ponte',
  sot: 'Tablatura', start_of_tab: 'Tablatura', sog: 'Acordes', start_of_grid: 'Acordes',
};

/** "{start_of_chorus: label="Refrão 2"}" ou "{start_of_chorus: Refrão 2}". */
const rotulo = (valor: string) => (/label\s*=\s*"([^"]*)"/i.exec(valor)?.[1] ?? valor).replace(/[[\]]/g, '').trim();
const nomeDaParte = (nome: string) => {
  const limpo = nome.replace(/:$/, '').trim();
  // "[G]" sozinho seria lido como acorde, não como nome de parte.
  return ehAcorde(limpo) ? `Parte ${limpo}` : limpo;
};

/** Passa para o jeito que o app já lê: "[Parte]" sozinha na linha e acordes entre colchetes. Texto comum volta igual. */
export function lerChordPro(texto: string): CifraLida {
  const limpo = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!ehChordPro(limpo)) return { conteudo: limpo.trimEnd(), tom: null, capotraste: null };
  const linhas: string[] = [];
  let tom: string | null = null;
  let capotraste: number | null = null;
  const abrir = (nome: string) => {
    if (linhas.length > 0 && linhas.at(-1) !== '') linhas.push('');
    linhas.push(`[${nomeDaParte(nome)}]`);
  };
  for (const linha of limpo.split('\n')) {
    if (linha.startsWith('#')) continue;
    const d = DIRETIVA.exec(linha);
    if (!d) { linhas.push(linha.trimEnd()); continue; }
    let nome = d[1]!.toLowerCase();
    let valor = d[2] ?? '';
    if (nome === 'meta') [, nome, valor] = (/^(\S+)\s*(.*)$/.exec(valor) ?? ['', '', '']) as [string, string, string];
    if (nome === 'key') tom ??= lerTom(valor);
    else if (nome === 'capo') capotraste ??= Number(/^\d+/.exec(valor)?.[0] ?? 0) || null;
    else if (PARTES[nome]) abrir(rotulo(valor) || PARTES[nome]);
    else if (/^start_of_\w+$/.test(nome)) abrir(rotulo(valor) || nome.slice(9));
    // Fim da parte: uma linha vazia separa do que vem depois.
    else if (/^(?:end_of_\w+|eo[a-z])$/.test(nome)) linhas.push('');
    else if (nome === 'chorus') abrir(rotulo(valor) || 'Refrão');
    else if (/^(?:comment|c|ci|cb|comment_italic|comment_box)$/.test(nome) && rotulo(valor)) abrir(rotulo(valor));
  }
  return { conteudo: linhas.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, ''), tom, capotraste };
}

/** "Am", "A minor" e "Bbmin" viram o jeito curto do app. */
function lerTom(valor: string): string | null {
  const m = /^([A-Ga-g])(#|b|♯|♭)?\s*(m|min|minor)?$/.exec(valor.trim());
  const curto = m ? `${m[1]!.toUpperCase()}${(m[2] ?? '').replace('♯', '#').replace('♭', 'b')}${m[3] ? 'm' : ''}` : '';
  return Tom.safeParse(curto).success ? curto : null;
}

export interface DadosDaCifra {
  titulo: string; autores: string[]; interprete: string | null; conteudo: string;
  /** Tom em que a cifra está escrita. */
  tom: string | null; bpm: number | null; compasso: string | null;
}

/** Grava a cifra da igreja em ChordPro, para abrir em outro programa ou guardar uma cópia. */
export function gravarChordPro(d: DadosDaCifra): string {
  const valor = (v: string) => v.replace(/[{}\n]/g, ' ').trim();
  const saida = [`{title: ${valor(d.titulo)}}`];
  for (const a of d.autores) saida.push(`{composer: ${valor(a)}}`);
  if (d.interprete) saida.push(`{artist: ${valor(d.interprete)}}`);
  if (d.tom) saida.push(`{key: ${d.tom}}`);
  if (d.bpm) saida.push(`{tempo: ${d.bpm}}`);
  if (d.compasso) saida.push(`{time: ${d.compasso}}`);
  saida.push('');
  let noRefrao = false;
  const fecharRefrao = () => {
    if (!noRefrao) return;
    // O fim do refrão vem antes da linha vazia que separa as partes.
    let i = saida.length;
    while (saida[i - 1] === '') i -= 1;
    saida.splice(i, 0, '{end_of_chorus}');
    noRefrao = false;
  };
  for (const l of lerLetra(d.conteudo)) {
    if (l.tipo === 'vazia') saida.push('');
    else if (l.tipo === 'secao') {
      fecharRefrao();
      noRefrao = /refr[ãa]o|coro|chorus/i.test(l.nome);
      saida.push(noRefrao ? `{start_of_chorus: ${valor(l.nome)}}` : `{comment: ${valor(l.nome)}}`);
    } else {
      const texto = l.palavras.flat().map((t) => (!t.acorde ? t.texto : ehAcorde(t.acorde) ? `[${t.acorde}]${t.texto}` : `${t.acorde}${t.texto}`)).join('').trimEnd();
      // "#" no começo da linha seria um comentário e sumiria.
      saida.push(texto.startsWith('#') ? ` ${texto}` : texto);
    }
  }
  fecharRefrao();
  return `${saida.join('\n').trimEnd()}\n`;
}

/** Arquivo antigo de Windows não vem em UTF-8; sem isto, "ção" viraria símbolos. */
export function decodificar(bytes: ArrayBuffer): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/** Sem acento nem sinal: alguns sistemas trocam o nome inteiro por "download". */
export const nomeDeArquivo = (titulo: string) =>
  titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]+/g, ' ').replace(/\s+/g, ' ').trim() || 'cifra';
