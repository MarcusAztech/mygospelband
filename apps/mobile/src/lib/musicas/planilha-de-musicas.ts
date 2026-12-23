import { COMPASSOS, TEMAS, type CriarMusicaIgreja, type Musica, type SalvarVersao, type Tema } from '@mgb/contratos';
import { lerTom } from '../tom';
import { lerBpm, nossa, NOME_TEMA, simples } from './dados';
import { chaveDoLink } from './links-iguais';
import { chaveDoNome } from './nomes-parecidos';

/** Junta as linhas da planilha em músicas: uma linha por versão, como na planilha que o próprio app baixa. Sem React. */

export type VersaoLida = Omit<SalvarVersao, 'principal'> & { nome: string };
export interface MusicaLida { titulo: string; interprete: string; autores: string[]; temas: Tema[]; origem: string; versoes: VersaoLida[] }
export interface PlanilhaLida { musicas: MusicaLida[]; semNome: number }

type Campo = 'titulo' | 'interprete' | 'versao' | 'tom' | 'bpm' | 'compasso' | 'duracao' | 'temas' | 'obsMusica' | 'obsVersao' | 'album' | 'autores' | 'origem' | 'link';
const COLUNAS: Record<string, Campo> = {
  titulo: 'titulo', musica: 'titulo', nome: 'titulo', 'nome da musica': 'titulo', louvor: 'titulo', cancao: 'titulo',
  artista: 'interprete', interprete: 'interprete', cantor: 'interprete', banda: 'interprete', ministerio: 'interprete',
  'nome da versao': 'versao', versao: 'versao', tom: 'tom', tonalidade: 'tom', bpm: 'bpm', andamento: 'bpm', compasso: 'compasso', duracao: 'duracao', tempo: 'duracao',
  classificacoes: 'temas', classificacao: 'temas', temas: 'temas', tema: 'temas', momento: 'temas',
  'observacao da musica': 'obsMusica', 'observacao da versao': 'obsVersao', observacao: 'obsVersao', observacoes: 'obsVersao',
  album: 'album', autores: 'autores', autor: 'autores', compositor: 'autores', compositores: 'autores', origem: 'origem',
  video: 'link', letra: 'link', cifra: 'link', audio: 'link', referencias: 'link', link: 'link', links: 'link', 'outros links': 'link', youtube: 'link', spotify: 'link', 'cifra club': 'link',
};

/** Nomes de classificação que outros apps usam para os mesmos momentos. "Louvor" vale para tudo e não vira momento. */
const OUTROS_TEMAS: Record<string, Tema> = { alegria: 'celebracao', jubilo: 'celebracao', contemplacao: 'adoracao', hinos: 'hino', 'santa ceia': 'ceia', ofertorio: 'oferta', kids: 'infantil' };
const temaDe = (t: string): Tema | undefined => TEMAS.find((x) => x === simples(t) || simples(NOME_TEMA[x]) === simples(t)) ?? OUTROS_TEMAS[simples(t)];

/** "5:12", "0:05:12" ou a fração do dia em que o Excel guarda horas. "11:45" digitado vira 11h45 lá: aqui são minutos e segundos. */
export function segundosDaCelula(t: string): number | null {
  const partes = /^(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)$/.exec(t);
  let s = partes ? Number(partes[1] ?? 0) * 3600 + Number(partes[2]) * 60 + Number(partes[3]) : null;
  if (s === null && /^0?\.\d+(?:e-\d+)?$/i.test(t)) s = Math.round(Number(t) * 86_400);
  if (s !== null && s > 3600 && s % 60 === 0) s /= 60;
  return s !== null && s >= 10 && s <= 3600 ? s : null;
}

/** Link copiado da busca do Google leva ao Google: aqui fica o site de verdade. */
function arrumarLink(t: string): string | null {
  try {
    let u = new URL(t.replace(/^http:/i, 'https:'));
    if (/(?:^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === '/url') u = new URL((u.searchParams.get('url') ?? u.searchParams.get('q') ?? '').replace(/^http:/i, 'https:'));
    return u.protocol === 'https:' && u.hostname.includes('.') && u.href.length <= 500 ? u.href : null;
  } catch { return null; }
}

/** Só diz que é ao vivo: não ajuda ninguém a tocar. */
const SEM_NOVIDADE = /^\(?ao vivo\)?$/i;
const cortar = (t: string, n: number) => t.replace(/\s+/g, ' ').trim().slice(0, n).trim();

/** Nulo quando nenhuma das primeiras linhas tem o nome das colunas. */
export function musicasDaTabela(linhas: string[][]): PlanilhaLida | null {
  const campos = (l: string[]) => l.map((c) => COLUNAS[simples(c)]);
  const topo = linhas.slice(0, 15).findIndex((l) => campos(l).includes('titulo') && campos(l).filter(Boolean).length >= 2);
  if (topo < 0) return null;
  const colunas = campos(linhas[topo]!);
  const musicas = new Map<string, MusicaLida>();
  let semNome = 0;
  for (const linha of linhas.slice(topo + 1)) {
    if (!linha.some((c) => c)) continue;
    const ler = (campo: Campo) => linha.filter((c, n) => colunas[n] === campo && c);
    const um = (campo: Campo) => ler(campo)[0] ?? '';
    const titulo = cortar(um('titulo'), 160);
    if (!titulo) { semNome += 1; continue; }
    const interprete = cortar(um('interprete'), 120);
    // Traço, vírgula ou "e" não separam: fazem parte de muito nome de classificação e de gente.
    const temas = um('temas').split(/[,;/]/).flatMap((t) => temaDe(t) ?? []);
    const chave = `${chaveDoNome(titulo)}|${simples(interprete)}`;
    const m = musicas.get(chave) ?? { titulo, interprete, autores: [], temas: [], origem: cortar(um('origem'), 300), versoes: [] };
    musicas.set(chave, m);
    m.temas = [...new Set([...m.temas, ...temas])];
    if (m.autores.length === 0) m.autores = um('autores').split(/[,;]/).map((a) => cortar(a, 120)).filter(Boolean).slice(0, 10);

    const tomLido = lerTom(um('tom').replace('♯', '#').replace('♭', 'b'));
    const tom = tomLido && `${tomLido.nota}${tomLido.menor ? 'm' : ''}`;
    const vistos = new Set<string>();
    const links = ler('link').flatMap((c) => c.split(/\s+/)).flatMap((c) => arrumarLink(c) ?? []).filter((url) => {
      const k = chaveDoLink(url) ?? url;
      return !vistos.has(k) && !!vistos.add(k);
    }).slice(0, 8);
    const album = um('album');
    const observacoes = [um('obsMusica'), um('obsVersao'), !!um('tom') && !tom && `Tom na planilha: ${um('tom')}`, chaveDoNome(album) !== chaveDoNome(titulo) && album && `Álbum: ${album}`]
      .filter((t): t is string => !!t && !SEM_NOVIDADE.test(t.trim())).join('\n').slice(0, 1000).trim();
    const nome = cortar(um('versao'), 60) || 'Original';
    const repete = (n: string) => m.versoes.some((v) => simples(v.nome) === simples(n));
    // Duas "Original" na mesma música: o tom diz qual é qual.
    let unico = repete(nome) && tom ? `${nome} em ${tom}` : nome;
    for (let n = 2; repete(unico); n++) unico = `${nome} ${n}`;
    m.versoes.push({
      nome: unico, interprete: interprete || null, tom, bpm: lerBpm(um('bpm')) ?? null, compasso: COMPASSOS.find((c) => c === um('compasso')) ?? null,
      duracaoSegundos: segundosDaCelula(um('duracao')), links, observacoes: observacoes || null,
    });
  }
  return { musicas: [...musicas.values()], semNome };
}

/** O que fazer com cada música da planilha, olhando o que a igreja já tem. */
export type DestinoLido = { tipo: 'nova'; mesmoNome: boolean } | { tipo: 'completar'; musica: Musica; faltam: VersaoLida[] } | { tipo: 'ja tem' };

export function destinosDaPlanilha(lidas: MusicaLida[], daIgreja: Musica[]): DestinoLido[] {
  const minhas = daIgreja.filter(nossa);
  return lidas.map((l) => {
    const iguais = minhas.filter((m) => chaveDoNome(m.titulo) === chaveDoNome(l.titulo));
    // Sem artista de um dos lados, o nome igual basta. Outro artista é outra gravação: entra separada e a liderança junta se quiser.
    const musica = iguais.find((m) => !l.interprete || m.versoes.every((v) => !v.interprete) || m.versoes.some((v) => simples(v.interprete ?? '') === simples(l.interprete)));
    if (!musica) return { tipo: 'nova', mesmoNome: iguais.length > 0 || lidas.some((o) => o !== l && chaveDoNome(o.titulo) === chaveDoNome(l.titulo)) };
    const faltam = l.versoes.filter((v) => !musica.versoes.some((e) => e.daIgreja && simples(e.nome) === simples(v.nome)));
    return faltam.length > 0 ? { tipo: 'completar', musica, faltam } : { tipo: 'ja tem' };
  });
}

/** A primeira versão da planilha é a principal, até a igreja escolher outra. */
export function paraCriar(l: MusicaLida, origemSemArtista: string): CriarMusicaIgreja {
  const [versao, ...outrasVersoes] = l.versoes;
  return {
    titulo: l.titulo, autores: l.autores, temas: l.temas, versao, outrasVersoes,
    origemDeclarada: l.origem.length >= 3 ? l.origem : l.interprete ? `Gravação de outro artista: ${l.interprete}` : origemSemArtista.trim(),
  };
}
