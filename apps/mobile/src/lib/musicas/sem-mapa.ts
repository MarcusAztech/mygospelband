import type { Letra, Musica, ParteMapa, SalvarVersao, VersaoMusica } from '@mgb/contratos';
import { emUso } from './dados';
import { mapaDaCifra } from './mapa-da-cifra';
import { paraVersao, rascunhoDaVersao } from './rascunhos';

/** Versões sem mapa da canção cuja letra já diz as partes. Sem React. */

export interface MapaPronto { musica: Musica; versao: VersaoMusica; mapa: ParteMapa[]; fora: string[] }

/** Versões da igreja, em uso, ainda sem mapa. */
const semMapa = (lista: Musica[]) => lista.filter(emUso).flatMap((musica) => musica.versoes.flatMap((versao) => (versao.daIgreja && versao.mapa.length === 0 ? [{ musica, versao }] : [])));

export const faltaMapa = (lista: Musica[]): boolean => semMapa(lista).length > 0;

/** As que a cifra ou a letra resolve, por nome. Com uma parte só não há o que guiar. */
export function mapasProntos(lista: Musica[], letras: Letra[]): MapaPronto[] {
  const porVersao = new Map(letras.map((l) => [l.versaoId, l.conteudo]));
  return semMapa(lista)
    .map((r) => ({ ...r, ...mapaDaCifra(porVersao.get(r.versao.id) ?? '') }))
    .filter((r) => r.mapa.length > 1)
    .sort((a, b) => a.musica.titulo.localeCompare(b.musica.titulo, 'pt-BR') || a.versao.nome.localeCompare(b.versao.nome, 'pt-BR'));
}

/** A mesma versão, com o mapa. O resto fica como está. */
export const comMapa = (r: MapaPronto): SalvarVersao => ({ ...paraVersao(rascunhoDaVersao(r.versao))!, mapa: r.mapa });
