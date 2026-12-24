import { tr } from '@/lib/idioma';
import { temAcordes, type CriarMusicaIgreja, type Letra, type Musica, type SalvarLetra, type SalvarVersao, type VersaoMusica } from '@mgb/contratos';
import { lerChordPro, lerFicha, separarMusicas, TAMANHO_MAXIMO_CIFRA, type CifraLida, type FichaDoArquivo } from './chordpro';
import { simples, versaoPrincipal } from './dados';
import { lerHolyrics } from './holyrics';
import { tomDaCifra } from './tom-da-cifra';
import { mapaDaCifra } from './mapa-da-cifra';

/** Traz várias cifras de arquivos. Sem React, para poder testar. */

export type CifraDoArquivo = CifraLida & Omit<FichaDoArquivo, 'titulo'> & {
  titulo: string;
  /** O arquivo não dizia o tom: ele saiu dos acordes, e a tela avisa. */
  tomPelosAcordes: boolean;
  /** Veio do programa de projeção: tem a letra, sem acordes. */
  soLetra?: boolean;
};

/** Sem título dentro do arquivo, vale o nome dele. */
export function cifrasDoArquivo(nome: string, texto: string): CifraDoArquivo[] {
  const doHolyrics = lerHolyrics(texto);
  if (doHolyrics) return doHolyrics;
  const partes = separarMusicas(texto);
  const doNome = nome.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim().slice(0, 150) || tr('Sem nome');
  return partes.flatMap((parte, n) => {
    const lida = lerChordPro(parte);
    if (!lida.conteudo) return [];
    const { titulo, ...ficha } = lerFicha(parte);
    const tom = lida.tom ?? tomDaCifra(lida.conteudo);
    return [{ ...lida, ...ficha, tom, tomPelosAcordes: !lida.tom && !!tom, titulo: titulo ?? (partes.length > 1 ? `${doNome} ${n + 1}` : doNome) }];
  });
}

export type Destino =
  | { tipo: 'nova' }
  /** A música existe, mas nenhuma versão da igreja é deste artista. */
  | { tipo: 'outra versao'; musica: Musica }
  | { tipo: 'versao'; musica: Musica; versao: VersaoMusica }
  | { tipo: 'repetida' }
  | { tipo: 'grande' };

const chave = (c: Pick<CifraDoArquivo, 'titulo' | 'interprete'>) => `${simples(c.titulo)}|${simples(c.interprete ?? '')}`;

/** Onde cada cifra entra: na versão do mesmo artista, na principal quando o arquivo não diz o artista, ou numa nova. */
export function destinos(cifras: CifraDoArquivo[], daIgreja: Musica[]): Destino[] {
  const vistas = new Set<string>();
  return cifras.map((c) => {
    if (c.conteudo.length > TAMANHO_MAXIMO_CIFRA) return { tipo: 'grande' };
    if (vistas.has(chave(c))) return { tipo: 'repetida' };
    vistas.add(chave(c));
    const iguais = daIgreja.filter((m) => simples(m.titulo) === simples(c.titulo));
    // Cadastrada duas vezes: vale a que tem versão da igreja, e não a vazia.
    const musica = iguais.find((m) => m.camada === 'igreja' && m.versoes.some((v) => v.daIgreja)) ?? iguais.find((m) => m.camada === 'igreja') ?? iguais[0];
    if (!musica) return { tipo: 'nova' };
    const minhas = musica.versoes.filter((v) => v.daIgreja);
    const principal = versaoPrincipal(musica);
    const mesmoArtista = c.interprete ? minhas.find((v) => simples(v.interprete ?? '') === simples(c.interprete!)) : undefined;
    // A letra é a mesma em qualquer gravação: só a cifra de outro artista pede uma versão nova.
    const versao = mesmoArtista ?? (c.interprete && !c.soLetra ? undefined : minhas.find((v) => v.id === principal?.id) ?? minhas[0]);
    return versao ? { tipo: 'versao', musica, versao } : { tipo: 'outra versao', musica };
  });
}

/** O que esta parte usa da API, para o teste trocar por uma de mentira. */
export interface PortaCifras {
  criarMusica(corpo: CriarMusicaIgreja): Promise<Musica>;
  criarVersao(musicaId: string, corpo: SalvarVersao): Promise<Musica>;
  /** Nulo quando a versão ainda não tem letra. */
  letra(musicaId: string, versaoId: string): Promise<Letra | null>;
  salvarLetra(musicaId: string, versaoId: string, corpo: SalvarLetra): Promise<unknown>;
}

export interface OrigemDoLote { origem: SalvarLetra['origem']; detalhe: string; texto: string }

/** Guarda uma cifra e devolve a música como ficou. Nunca troca a cifra que a igreja já tem. */
export async function guardarCifra(porta: PortaCifras, c: CifraDoArquivo, destino: Destino, origem: OrigemDoLote): Promise<{ jaTinha: boolean; musica: Musica }> {
  if (destino.tipo === 'repetida' || destino.tipo === 'grande') throw new Error(tr('Esta cifra não pode entrar.'));
  const versao = { nome: c.interprete?.slice(0, 80) || 'Original', interprete: c.interprete, tom: c.tom, bpm: c.bpm, compasso: c.compasso as SalvarVersao['compasso'], mapa: mapaDaCifra(c.conteudo).mapa };
  let musica: Musica;
  let versaoId: string;
  if (destino.tipo === 'versao') {
    musica = destino.musica;
    versaoId = destino.versao.id;
    const atual = await porta.letra(musica.id, versaoId);
    // A cifra entra no lugar da letra sem acordes, que fica no histórico. Letra retirada não pode voltar.
    if (atual && (atual.conteudo === null || temAcordes(atual.conteudo) || !temAcordes(c.conteudo))) return { jaTinha: true, musica };
  } else if (destino.tipo === 'nova') {
    musica = await porta.criarMusica({ titulo: c.titulo, autores: c.autores, bpm: c.bpm, origemDeclarada: origem.texto.slice(0, 300), versao });
    versaoId = musica.versoes[0]!.id;
  } else {
    const antes = new Set(destino.musica.versoes.map((v) => v.id));
    musica = await porta.criarVersao(destino.musica.id, versao);
    versaoId = musica.versoes.find((v) => !antes.has(v.id))!.id;
  }
  await porta.salvarLetra(musica.id, versaoId, { conteudo: c.conteudo, tom: c.soLetra ? null : c.tom, origem: origem.origem, detalheOrigem: origem.detalhe, declaro: true });
  return { jaTinha: false, musica };
}
