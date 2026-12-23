import type { CriarMusicaIgreja, DadosDoLink, Musica } from '@mgb/contratos';
import { lerBpm, simples } from './dados';
import { numeroComHinario, numeroNoHinario } from './hinario';
import { chaveDoLink } from './links-iguais';
import { chaveDoNome, PARECIDA, semelhanca } from './nomes-parecidos';

/** Lê a lista de músicas colada de uma planilha, do bloco de notas ou do WhatsApp. Sem React, para poder testar. */

export interface LinhaLida {
  titulo: string; interprete: string; tom: string | null; bpm: number | null; link: string | null;
  /** O que veio na linha e o app não soube onde pôr. */
  sobra: string[];
  /** Hino escrito com o número do Cantor Cristão, e a música do catálogo que tem esse número. */
  hino?: { numero: number; musicaId: string | null };
}

const MARCADOR = /^\s*(?:\d{1,3}\s*[.)ºª°-]\s*|[-–—•*▪►✓✅]+\s+)/u;
const COLUNAS: Record<string, keyof LinhaLida> = {
  titulo: 'titulo', musica: 'titulo', nome: 'titulo', 'nome da musica': 'titulo', louvor: 'titulo', cancao: 'titulo',
  artista: 'interprete', interprete: 'interprete', cantor: 'interprete', banda: 'interprete', ministerio: 'interprete', versao: 'interprete',
  tom: 'tom', tonalidade: 'tom', bpm: 'bpm', andamento: 'bpm', link: 'link', youtube: 'link',
};

/** "f#m", "Tom: Bb", "(G)" → tom. Nulo se não for um tom. */
export function lerTomEscrito(t: string): string | null {
  const m = /^\(?\s*(?:tom\s*:?\s*)?([a-g])\s*([#♯b♭]?)\s*(m?)\s*\)?$/i.exec(t.trim());
  // "M" maiúsculo é maior em algumas planilhas; só o minúsculo é menor.
  return m ? `${m[1]!.toUpperCase()}${m[2]!.replace('♯', '#').replace(/[♭B]/, 'b')}${m[3] === 'm' ? 'm' : ''}` : null;
}

const lerAndamento = (t: string) => {
  const m = /^(?:bpm\s*:?\s*)?(\d{2,3})\s*(?:bpm)?$/i.exec(t.trim());
  return m ? lerBpm(m[1]!) ?? null : null;
};
const lerLink = (t: string) => (/^https:\/\/\S+\.\S+$/.test(t) && t.length <= 500 ? t : null);

/** A linha é só um link, com ou sem marcador na frente. */
const soLink = (linha: string) => lerLink(linha.replace(MARCADOR, '').trim());

/** "3. https://…" é um item da lista, e não o link do item de cima. O "▶" acompanha o nome. */
const ITEM = /^\s*(?:\d{1,3}\s*[.)ºª°-]|[-–—•*▪✓✅]\s)/u;

/**
 * No grupo é comum o nome vir numa linha e o link na de baixo: aqui os dois viram uma linha só.
 * "Músicas de domingo:" é título da lista, e não o nome da música do link que vem depois.
 */
function juntarLinks(linhas: string[]): string[] {
  const saida: string[] = [];
  for (const l of linhas) {
    const anterior = saida[saida.length - 1];
    const link = soLink(l);
    if (link && anterior && !ITEM.test(l) && !/https:\/\//.test(anterior) && !/:\s*$/.test(anterior)) saida[saida.length - 1] = `${anterior} ${link}`;
    else saida.push(l);
  }
  return saida;
}

const emLinhas = (texto: string) => juntarLinks(texto.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim()));

/** Links que vieram sem nome. O app ainda precisa perguntar o nome da música ao site. */
export const linksSemNome = (texto: string): string[] => [...new Set(emLinhas(texto).flatMap((l) => soLink(l) ?? []))];

/** Põe o nome e o artista na frente de cada link que o app conseguiu ler. Os outros ficam como estão. */
export function comNomes(texto: string, lidos: DadosDoLink[], artistaPrimeiro = false): string {
  const porLink = new Map(lidos.map((d) => [d.url, d]));
  const limpo = (t: string) => t.replace(/\s+/g, ' ').trim();
  return emLinhas(texto).map((l) => {
    const d = porLink.get(soLink(l) ?? '');
    if (!d?.titulo) return l;
    const nomes = d.interprete ? [limpo(d.titulo), limpo(d.interprete)] : [limpo(d.titulo)];
    // Tabulação separa sem confundir com o traço que alguns nomes têm.
    return [...(artistaPrimeiro ? nomes.reverse() : nomes), d.url].join('\t');
  }).join('\n');
}

function partir(linha: string): string[] {
  const separador = linha.includes('\t') ? /\t/ : linha.includes(';') ? /;/ : linha.includes('|') ? /\|/ : /\s+[-–—]\s+/;
  return linha.split(separador).map((c) => c.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"').trim());
}

/** Uma linha por música. A primeira linha pode dar o nome das colunas; sem isso, vale título, artista e o resto pelo jeito. */
export function lerListaColada(texto: string, artistaPrimeiro = false): LinhaLida[] {
  const linhas = emLinhas(texto);
  if (linhas.length === 0) return [];
  const titulos = partir(linhas[0]!);
  const nomes = titulos.map((c) => COLUNAS[simples(c)]);
  const conhecidos = nomes.filter(Boolean).length;
  // Uma palavra só ("Louvor") pode ser o nome de uma música: na dúvida ela fica na lista, e a pessoa desmarca.
  const cabecalho = nomes.includes('titulo') && conhecidos >= 2 && (conhecidos === nomes.length || conhecidos >= 3) ? nomes : null;
  return linhas.slice(cabecalho ? 1 : 0).flatMap((l) => {
    const saida: LinhaLida = { titulo: '', interprete: '', tom: null, bpm: null, link: null, sobra: [] };
    const temColunas = l.includes('\t');
    // Em planilha a célula vazia guarda o lugar; em texto solto ela só atrapalha.
    const celulas = partir(temColunas ? l : l.replace(MARCADOR, '').replace(/\*([^*]+)\*/g, '$1'));
    const textos: string[] = [];
    celulas.forEach((celula, i) => {
      // "Nome da música https://…": o link no fim da célula sai do nome.
      const junto = /^(.+?)[\s:]+(https:\/\/\S+)$/.exec(celula);
      const noFim = junto && !saida.link ? lerLink(junto[2]!) : null;
      if (noFim) saida.link = noFim;
      const c = noFim ? junto![1]!.trim() : celula;
      if (!c) return;
      const coluna = cabecalho?.[i];
      // Coluna com um nome que o app não conhece ("Vezes tocada"): o número dela não é BPM.
      if (cabecalho && !coluna && titulos[i]) { saida.sobra.push(c); return; }
      const link = lerLink(c);
      // O primeiro texto é sempre nome: existe música chamada "A" ou "139".
      const podeSerDado = coluna ? coluna !== 'titulo' && coluna !== 'interprete' : textos.length > 0 || (temColunas && i > 0);
      const tom = podeSerDado ? lerTomEscrito(c) : null;
      const bpm = podeSerDado ? lerAndamento(c) : null;
      if (link && !saida.link) saida.link = link;
      else if (tom && !saida.tom) saida.tom = tom;
      else if (bpm && !saida.bpm) saida.bpm = bpm;
      else if (coluna === 'titulo') saida.titulo = c;
      else if (coluna === 'interprete') saida.interprete = c;
      else if (cabecalho) saida.sobra.push(c);
      else textos.push(c);
    });
    if (!cabecalho) {
      if (artistaPrimeiro && textos.length > 1) textos.splice(0, 2, textos[1]!, textos[0]!);
      [saida.titulo = '', saida.interprete = ''] = textos;
      saida.sobra = textos.slice(2);
    }
    // "Nome da música (G)": o tom no fim do nome, comum em mensagem de grupo.
    for (const campo of ['titulo', 'interprete'] as const) {
      const fim = saida.tom ? null : /^(.+?)\s*\(([^()]+)\)$/.exec(saida[campo]);
      const tom = fim && lerTomEscrito(`(${fim[2]})`);
      if (tom) { saida.tom = tom; saida[campo] = fim[1]!; }
    }
    // "Músicas de domingo:" é o título da lista.
    if (!saida.titulo || (/:$/.test(saida.titulo) && !saida.link && !saida.interprete)) return [];
    return [{ ...saida, titulo: saida.titulo.slice(0, 160), interprete: saida.interprete.slice(0, 120) }];
  });
}

export type Situacao = 'nova' | 'ja tem' | 'repetida na lista';

/** Compara pelo nome, sem acento e sem maiúscula, e pelo link. */
export function situacoes(linhas: LinhaLida[], titulosDaIgreja: string[], linksDaIgreja: string[] = []): Situacao[] {
  const chave = (url: string | null) => url && chaveDoLink(url);
  const temLink = new Set(linksDaIgreja.map(chave));
  const linksVistos = new Set<string>();
  const tem = new Set(titulosDaIgreja.map(simples));
  const vistas = new Set<string>();
  return linhas.map((l) => {
    const t = simples(l.titulo);
    const link = chave(l.link);
    if (tem.has(t) || (link && temLink.has(link))) return 'ja tem';
    if (vistas.has(t) || (link && linksVistos.has(link))) return 'repetida na lista';
    vistas.add(t);
    if (link) linksVistos.add(link);
    return 'nova';
  });
}

/** "CC 15 - Nome": o que vem depois do número é o nome do hino, e não o artista. */
export function comHinos(linhas: LinhaLida[], musicas: Musica[]): LinhaLida[] {
  return linhas.map((l) => {
    const noTitulo = numeroComHinario(l.titulo);
    const numero = noTitulo ?? numeroComHinario(l.interprete);
    if (!numero) return l;
    const nome = noTitulo ? l.interprete : l.titulo;
    const k = chaveDoNome(nome);
    // O mesmo hino aparece com o título ou com o primeiro verso. Nome bem diferente fica como a pessoa escreveu.
    const doCatalogo = musicas.find((m) => numeroNoHinario(m) === numero
      && (!k || semelhanca(k, chaveDoNome(m.titulo)) >= PARECIDA || k.startsWith(chaveDoNome(m.titulo))));
    return { ...l, titulo: doCatalogo?.titulo ?? (nome || l.titulo), interprete: '', hino: { numero, musicaId: doCatalogo?.id ?? null } };
  });
}

/** Com artista, a origem é a gravação dele; sem artista, vale a que a pessoa informou para a lista. */
export function musicaDaLinha(l: LinhaLida, origem: string): CriarMusicaIgreja {
  return {
    titulo: l.titulo, bpm: l.bpm,
    // Com o número na origem, a busca acha o hino por ele.
    origemDeclarada: l.hino ? `Cantor Cristão nº ${l.hino.numero}` : l.interprete ? `Gravação de outro artista: ${l.interprete}` : origem.trim(),
    versao: l.interprete || l.tom || l.bpm || l.link
      ? { nome: l.interprete.slice(0, 80) || 'Original', interprete: l.interprete || null, tom: l.tom, bpm: l.bpm, links: l.link ? [l.link] : [] }
      : undefined,
  };
}
