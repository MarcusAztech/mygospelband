import type { NivelOuvido, RodadaDecorar, TrechoParaDecorar } from '@mgb/contratos';
import { grausDoTom, musicaEmGraus } from './graus.js';
import { sorteio } from './ouvido.js';

/*
 * Decorar a música: os acordes de cada parte, para olhar, esconder e escrever de memória.
 * Só acordes, nunca a letra. Sem banco: a mesma semente dá sempre a mesma rodada.
 */

interface AcordeComSom { nome: string; notas: number[] }
interface Trecho { parte: string | null; pedaco: number; pedacos: number; vezes: number; acordes: AcordeComSom[] }
export interface MusicaParaDecorar { id: string; titulo: string; tom: string; trechos: Trecho[]; /** A música com que a pessoa pediu para começar. */ pedida?: boolean }

const POR_RODADA = 4;
/** Mais do que isto de uma vez não cabe na cabeça nem na tela. */
const POR_TRECHO = 8;
/** Com dois acordes não há o que decorar. */
const MINIMO = 3;
const OPCOES_MINIMAS = 4;
const TONS_COMUNS = ['G', 'C', 'D', 'A', 'E'];

/** O menor pedaço que, repetido, dá a sequência inteira. */
function semRepetir(acordes: AcordeComSom[]): { acordes: AcordeComSom[]; vezes: number } {
  const total = acordes.length;
  const n = acordes.findIndex((_, i) => i > 0 && total % i === 0 && acordes.every((a, j) => a.nome === acordes[j % i]!.nome));
  return n < 0 ? { acordes, vezes: 1 } : { acordes: acordes.slice(0, n), vezes: total / n };
}

/** Os trechos para decorar, na ordem da cifra; parte com a mesma sequência de outra não volta. Nulo se não sobra nenhum. */
export function trechosDaMusica(titulo: string, tom: string, letra: { conteudo: string | null; tom: string | null }): Trecho[] | null {
  const vistas = new Set<string>();
  const trechos = (musicaEmGraus(titulo, tom, letra, tom)?.partes ?? []).flatMap(({ parte, acordes: daParte }): Trecho[] => {
    const { acordes, vezes } = semRepetir(daParte.map((a) => ({ nome: a.acorde, notas: a.notas })));
    const chave = acordes.map((a) => a.nome).join(' ');
    if (acordes.length < MINIMO || vistas.has(chave)) return [];
    vistas.add(chave);
    const pedacos = Math.ceil(acordes.length / POR_TRECHO);
    const tamanho = Math.ceil(acordes.length / pedacos);
    return Array.from({ length: pedacos }, (_, i) => ({ parte, pedaco: i + 1, pedacos, vezes, acordes: acordes.slice(i * tamanho, (i + 1) * tamanho) }));
  });
  return trechos.length ? trechos : null;
}

/** Sem música com cifra: os caminhos comuns de um tom. */
function comuns(tom: string): MusicaParaDecorar {
  const { graus, caminhos } = grausDoTom(tom)!;
  const trechos = caminhos.map((c): Trecho => ({ parte: null, pedaco: 1, pedacos: 1, vezes: 1, acordes: c.map((n) => ({ nome: graus[n - 1]!.acorde, notas: graus[n - 1]!.notas })) }));
  return { id: '', titulo: '', tom, trechos };
}

/** Uma música só por rodada: decorar pede repetição, e a ordem das partes também se decora. */
export function montarRodadaDeDecorar(musicas: MusicaParaDecorar[], semente: number, nivel: NivelOuvido): RodadaDecorar {
  const embaralhar = sorteio(semente);
  const dela = musicas.find((m) => m.pedida) ?? embaralhar(musicas)[0];
  const { tom, trechos } = dela ?? comuns(embaralhar(TONS_COMUNS)[0]!);
  const quais = new Set(embaralhar(trechos.map((_, i) => i)).slice(0, POR_RODADA));
  const doTom = (grausDoTom(tom)?.graus ?? []).map((g) => ({ nome: g.acorde, notas: g.notas }));
  const montar = ({ acordes, ...resto }: Trecho, i: number): TrechoParaDecorar => {
    const porNome = new Map(acordes.map((a) => [a.nome, a]));
    // Os outros acordes da música confundem de um jeito útil; os do tom só completam.
    for (const a of [...trechos.flatMap((t) => t.acordes), ...doTom]) if (porNome.size < Math.max(OPCOES_MINIMAS, new Set(acordes.map((x) => x.nome)).size + 1) && !porNome.has(a.nome)) porNome.set(a.nome, a);
    // Em ordem alfabética, para a lista não contar a ordem da música.
    const opcoes = [...porNome.values()].sort((a, b) => (a.nome < b.nome ? -1 : 1));
    return {
      id: String(i + 1), ...resto, opcoes, certos: acordes.map((a) => opcoes.findIndex((o) => o.nome === a.nome)),
      dados: nivel === 1 ? acordes.flatMap((_, j) => (j % 2 ? [] : [j])) : [],
    };
  };
  return {
    nivel, musica: dela ? { id: dela.id, titulo: dela.titulo } : null, tom,
    // Ninguém tem na memória um caminho que acabou de ser sorteado.
    olharAntes: nivel !== 3 || !dela,
    musicas: musicas.map(({ id, titulo }) => ({ id, titulo })), trechos: trechos.filter((_, i) => quais.has(i)).map(montar),
  };
}
