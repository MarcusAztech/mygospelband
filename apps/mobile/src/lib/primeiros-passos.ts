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
    { chave: 'musicas', titulo: 'Cadastre as músicas', ajuda: 'Cole a lista que a igreja já tem ou comece por uma.', feito: musicas.some(nossa) },
    { chave: 'culto', titulo: 'Marque o próximo culto', ajuda: 'Data, horário e quem vai tocar.', feito: jaTocou || cultos.length > 0 },
    { chave: 'repertorio', titulo: 'Monte o repertório', ajuda: 'As músicas do culto, com tom e versão.', feito: jaTocou || cultos.some((c) => c.repertorio.length > 0) },
    { chave: 'convidar', titulo: 'Convide a banda', ajuda: 'Um link só serve para o grupo todo.', feito: membros > 1 },
  ];
}
