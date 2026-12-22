import type { Musica } from '@mgb/contratos';
import { daIgrejaPrimeiro } from './dados';
import { comNomes, lerListaColada, linksSemNome } from './lista-colada';
import { chaveDoNome, PARECIDA, QUASE_IGUAL, semelhanca } from './nomes-parecidos';
import { idDoVideo } from './ouvir-tudo';

/** Casa a lista colada do grupo com as músicas que a igreja já tem. Sem React, para poder testar. */

export interface LinhaCasada {
  titulo: string; tom: string | null; interprete: string;
  /** Da mais parecida para a menos, até três. */
  opcoes: Musica[];
  /** A primeira opção é a música, sem precisar perguntar. */
  certa: boolean;
  /** O nome é o mesmo. Certa e não exata: o app corrigiu, e a pessoa pode discordar. */
  exata: boolean;
  /** Versão que tem o link escrito na linha. */
  versaoId: string | null;
}

const NUMERADA = /^\s*\*?\d{1,3}\s*(?:[.)ºª°]\s*|[-–—]\s+)\S/u;

/**
 * Numa mensagem de grupo com a lista numerada, só as linhas com número são músicas: o resto é data, escala, versão e link.
 * Uma linha sem número que tem o nome exato de uma música também fica.
 */
function linhasDeMusica(texto: string, nomes: Set<string>): string {
  // "2. Canção (G) · Ana canta": depois do ponto vem o que o app escreveu para a banda.
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+·\s.*$/u, ''));
  if (linhas.filter((l) => NUMERADA.test(l)).length < 2) return linhas.join('\n');
  // Com tabulação e link no fim é a linha a que o app pôs o nome.
  return linhas.filter((l) => NUMERADA.test(l) || /\thttps:\/\/\S+$/.test(l) || nomes.has(chaveDoNome(l))).join('\n');
}

/** O mesmo vídeo, faixa ou cifra tem endereços diferentes: "?si=…", "intl-pt", "www". Nulo se o app não sabe comparar. */
export function chaveDoLink(url: string): string | null {
  const video = idDoVideo(url);
  if (video) return `yt:${video}`;
  const m = /^https:\/\/(?:www\.)?(open\.spotify\.com|cifraclub\.com(?:\.br)?)\/([^?#]+)/i.exec(url);
  if (!m) return null;
  const partes = m[2]!.split('/').filter((p) => p && !p.startsWith('intl-'));
  return partes.length >= 2 ? `${m[1]!.toLowerCase().split('.')[0] === 'open' ? 'spotify' : 'cifra'}:${partes[0]}/${partes[1]}` : null;
}

function porLink(musicas: Musica[]) {
  const mapa = new Map<string, { musica: Musica; versaoId: string }>();
  for (const musica of daIgrejaPrimeiro(musicas)) {
    for (const v of musica.versoes) for (const l of v.links) {
      const k = chaveDoLink(l.url);
      if (k && !mapa.has(k)) mapa.set(k, { musica, versaoId: v.id });
    }
  }
  return (url: string | null) => mapa.get((url && chaveDoLink(url)) ?? '') ?? null;
}

/** Links sozinhos que não são de nenhuma música do catálogo: o nome precisa vir do site. */
export function linksDesconhecidos(texto: string, musicas: Musica[]): string[] {
  const achar = porLink(musicas);
  return linksSemNome(texto).filter((url) => !achar(url));
}

export function casarLista(texto: string, musicas: Musica[]): LinhaCasada[] {
  const ordenadas = daIgrejaPrimeiro(musicas).map((musica) => ({ musica, chave: chaveDoNome(musica.titulo) }));
  const achar = (nome: string) => {
    const k = chaveDoNome(nome);
    return ordenadas.map((o) => ({ musica: o.musica, nota: semelhanca(k, o.chave) })).filter((o) => o.nota >= PARECIDA)
      .sort((a, b) => b.nota - a.nota).slice(0, 3);
  };
  const peloLink = porLink(musicas);
  const comConhecidas = comNomes(texto, linksSemNome(texto).flatMap((url) => {
    const m = peloLink(url)?.musica;
    return m ? [{ servico: 'outro' as const, url, titulo: m.titulo, interprete: null, versao: null }] : [];
  }));
  return lerListaColada(linhasDeMusica(comConhecidas, new Set(ordenadas.map((o) => o.chave)))).map((l) => {
    const doLink = peloLink(l.link);
    if (doLink) return { titulo: l.titulo, interprete: l.interprete, tom: l.tom, opcoes: [doLink.musica], certa: true, exata: true, versaoId: doLink.versaoId };
    let { titulo, interprete } = l;
    let achadas = achar(titulo);
    // "Banda - Canção": o nome da música pode ter vindo depois.
    if (interprete && achadas[0]?.nota !== 1) {
      const aoContrario = achar(interprete);
      if ((aoContrario[0]?.nota ?? 0) > (achadas[0]?.nota ?? 0)) {
        achadas = aoContrario;
        [titulo, interprete] = [interprete, titulo];
      }
    }
    const [primeira, segunda] = achadas;
    const certa = !!primeira && (primeira.nota === 1 || (primeira.nota >= QUASE_IGUAL && (segunda?.nota ?? 0) < primeira.nota));
    return { titulo, interprete, tom: l.tom, opcoes: achadas.map((o) => o.musica), certa, exata: primeira?.nota === 1, versaoId: null };
  });
}

/** Versão do artista escrito na lista. Nula se ele não foi escrito ou a igreja não tem versão dele. */
export function versaoDoArtista(m: Musica, interprete: string) {
  const k = chaveDoNome(interprete);
  return k ? m.versoes.find((v) => chaveDoNome(v.interprete ?? '') === k || chaveDoNome(v.nome) === k) ?? null : null;
}
