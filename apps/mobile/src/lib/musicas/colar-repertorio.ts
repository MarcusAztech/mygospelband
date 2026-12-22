import type { Musica } from '@mgb/contratos';
import { daIgrejaPrimeiro, simples } from './dados';
import { lerListaColada } from './lista-colada';

/** Casa a lista colada do grupo com as músicas que a igreja já tem. Sem React, para poder testar. */

export interface LinhaCasada {
  titulo: string; tom: string | null; interprete: string;
  /** Da mais parecida para a menos, até três. */
  opcoes: Musica[];
  /** A primeira opção é a música, sem precisar perguntar. */
  certa: boolean;
  /** O nome é o mesmo. Certa e não exata: o app corrigiu, e a pessoa pode discordar. */
  exata: boolean;
}

const NUMERADA = /^\s*\*?\d{1,3}\s*(?:[.)ºª°]\s*|[-–—]\s+)\S/u;
const PARECIDA = 0.72;
const QUASE_IGUAL = 0.88;

/** Só letras e números, sem "(Ao vivo)" nem pontuação. Nome que é só parênteses fica inteiro. */
function chave(titulo: string): string {
  const limpo = (t: string) => simples(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return limpo(titulo.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')) || limpo(titulo);
}

/** Quantas letras é preciso trocar, tirar ou pôr para um texto virar o outro. */
function distancia(a: string, b: string): number {
  let linha = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(linha[j]! + 1, nova[j - 1]! + 1, linha[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    linha = nova;
  }
  return linha[b.length]!;
}

/** De 0 a 1. Um nome que é o começo do outro ("Grande é o Senhor" e "Grande é o Senhor e mui digno") vale como parecido, nunca como certo. */
function semelhanca(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maior = Math.max(a.length, b.length);
  const menor = Math.min(a.length, b.length);
  if (menor >= 4 && (`${a} `.startsWith(`${b} `) || `${b} `.startsWith(`${a} `))) return 0.8;
  // Mesmo trocando só o que falta, não chega: evita a conta comprida.
  if (menor / maior < PARECIDA) return 0;
  return 1 - distancia(a, b) / maior;
}

/**
 * Numa mensagem de grupo com a lista numerada, só as linhas com número são músicas: o resto é data, escala, versão e link.
 * Uma linha sem número que tem o nome exato de uma música também fica.
 */
function linhasDeMusica(texto: string, nomes: Set<string>): string {
  // "2. Canção (G) · Ana canta": depois do ponto vem o que o app escreveu para a banda.
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+·\s.*$/u, ''));
  if (linhas.filter((l) => NUMERADA.test(l)).length < 2) return linhas.join('\n');
  return linhas.filter((l) => NUMERADA.test(l) || nomes.has(chave(l))).join('\n');
}

export function casarLista(texto: string, musicas: Musica[]): LinhaCasada[] {
  const ordenadas = daIgrejaPrimeiro(musicas).map((musica) => ({ musica, chave: chave(musica.titulo) }));
  const achar = (nome: string) => {
    const k = chave(nome);
    return ordenadas.map((o) => ({ musica: o.musica, nota: semelhanca(k, o.chave) })).filter((o) => o.nota >= PARECIDA)
      .sort((a, b) => b.nota - a.nota).slice(0, 3);
  };
  return lerListaColada(linhasDeMusica(texto, new Set(ordenadas.map((o) => o.chave)))).map((l) => {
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
    return { titulo, interprete, tom: l.tom, opcoes: achadas.map((o) => o.musica), certa, exata: primeira?.nota === 1 };
  });
}

/** Versão do artista escrito na lista. Nula se ele não foi escrito ou a igreja não tem versão dele. */
export function versaoDoArtista(m: Musica, interprete: string) {
  const k = chave(interprete);
  return k ? m.versoes.find((v) => chave(v.interprete ?? '') === k || chave(v.nome) === k) ?? null : null;
}
