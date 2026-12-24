import { tr } from '@/lib/idioma';
import type { Culto, Musica } from '@mgb/contratos';
import { nossa } from './musicas/dados';

export type ChavePasso = 'musicas' | 'culto' | 'repertorio' | 'convidar';
export interface Passo { chave: ChavePasso; titulo: string; ajuda: string; feito: boolean }

/**
 * O caminho de uma igreja nova até o primeiro repertório com a banda. Música que já entrou num culto
 * prova que culto e repertório existiram: sem culto marcado nas férias, a lista não volta.
 */
export function primeirosPassos({ membros, musicas, cultos }: { membros: number; musicas: Musica[]; cultos: Culto[] }): Passo[] {
  const jaTocou = musicas.some((m) => m.uso?.ultimaVez || m.uso?.proximaVez);
  return [
    { chave: 'musicas', titulo: tr('Cadastre as músicas'), ajuda: tr('Cole a lista que a igreja já tem ou comece por uma.'), feito: musicas.some(nossa) },
    { chave: 'culto', titulo: tr('Marque o próximo culto'), ajuda: tr('Data, horário e quem vai tocar.'), feito: jaTocou || cultos.length > 0 },
    { chave: 'repertorio', titulo: tr('Monte o repertório'), ajuda: tr('As músicas do culto, com tom e versão.'), feito: jaTocou || cultos.some((c) => c.repertorio.length > 0) },
    { chave: 'convidar', titulo: tr('Convide a banda'), ajuda: tr('Um link só serve para o grupo todo.'), feito: membros > 1 },
  ];
}
