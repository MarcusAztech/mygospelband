import type { Musica, SalvarVersao, VersaoMusica } from '@mgb/contratos';
import { andamentoDoBpm } from './andamento';
import { emUso } from './dados';
import { paraVersao, rascunhoDaVersao } from './rascunhos';

/** BPM contado em dobro: muito site e muita planilha dizem 144 para uma música que a banda conta em 72. Sem React. */

export interface VersaoRapida { musica: Musica; versao: VersaoMusica; bpm: number; metade: number }

/** As versões da igreja com andamento de música animada. Só quem toca sabe quais estão em dobro. */
export const versoesRapidas = (lista: Musica[]): VersaoRapida[] => lista.filter(emUso)
  .flatMap((musica) => musica.versoes.flatMap((versao) => (versao.daIgreja && versao.bpm && andamentoDoBpm(versao.bpm) === 'animadas'
    ? [{ musica, versao, bpm: versao.bpm, metade: Math.round(versao.bpm / 2) }] : [])))
  .sort((a, b) => a.musica.titulo.localeCompare(b.musica.titulo, 'pt-BR') || Number(b.versao.principal) - Number(a.versao.principal));

/** A mesma versão, com metade do BPM. O resto fica como está. */
export const comMetade = (r: VersaoRapida): SalvarVersao => ({ ...paraVersao(rascunhoDaVersao(r.versao))!, bpm: r.metade });
