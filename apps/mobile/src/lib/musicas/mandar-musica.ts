import type { Musica, VersaoMusica } from '@mgb/contratos';
import { NOME_SERVICO, resumoVersao } from './dados';
import { mapaEscrito } from './mapa-da-cifra';

/** A música em texto, para mandar a quem vai aprender. Só dados e links: a letra e a cifra ficam no app. */
export function mensagemDaMusica(m: Pick<Musica, 'titulo' | 'autores'>, v: VersaoMusica): string {
  return [
    `*${m.titulo}*${v.tom ? ` (tom ${v.tom})` : ''}`,
    resumoVersao(v),
    ...(m.autores.length > 0 ? [`Autoria: ${m.autores.join(', ')}`] : []),
    ...(v.mapa.length > 0 ? ['', `Mapa: ${mapaEscrito(v.mapa)}`] : []),
    ...(v.observacoes ? ['', v.observacoes] : []),
    ...(v.links.length > 0 ? ['', ...v.links.map((l) => `${NOME_SERVICO[l.servico]}: ${l.url}`)] : []),
  ].join('\n');
}
