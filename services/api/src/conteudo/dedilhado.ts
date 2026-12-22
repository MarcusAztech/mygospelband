import type { DedoDaMaoDireita, DesenhoDeDedilhado, SequenciaDeDedilhado, TreinoDeDedilhado } from '@mgb/contratos';
import { formaDe } from './cordas.js';
import { type Acorde, simplificar, trechoSimples } from './treino.js';

/** Dedilhado no violão: um desenho da mão direita sobre acordes seguidos, de preferência os das músicas dos cultos. */

const dedos = (texto: string) => [...texto] as DedoDaMaoDireita[];

/** Do mais curto ao mais comprido. São desenhos comuns de estudo, nunca o arranjo de uma gravação. */
export const DESENHOS: DesenhoDeDedilhado[] = [
  { id: 'quatro', nome: 'Subindo', explica: 'Quatro notas, do grave ao agudo. Um dedo por tempo nas músicas em 4/4.', dedos: dedos('PIMA') },
  { id: 'descendo', nome: 'Descendo', explica: 'O grave e depois do agudo para dentro. Muda a cor sem mudar o acorde.', dedos: dedos('PAMI') },
  { id: 'sobe-desce', nome: 'Sobe e desce', explica: 'Seis notas por volta. Cai bem em 6/8 e em 3/4.', dedos: dedos('PIMAMI') },
  { id: 'oito', nome: 'Oito notas', explica: 'Duas por tempo em 4/4. O indicador volta sempre entre os outros dedos.', dedos: dedos('PIMIAIMI') },
];

export interface MusicaParaDedilhar { titulo: string; compasso: string | null; acordes: string[] }

const TOTAL = 3;
const ACORDES = 4;
const COMUNS = [['G', 'D', 'Em', 'C'], ['C', 'Am', 'F', 'G'], ['Am', 'F', 'C', 'G']];
const DE_TRES = new Set(['3/4', '6/8', '9/8', '12/8']);

const comForma = ({ nome, raiz, menor }: Acorde) => ({ nome, casas: formaDe(nome, raiz, menor) });

/** O começo do maior trecho com forma simples. */
function daMusica({ titulo, compasso, acordes }: MusicaParaDedilhar): SequenciaDeDedilhado | null {
  const trecho = trechoSimples(acordes, 'violao');
  if (!trecho) return null;
  return { musica: titulo, desenho: compasso && DE_TRES.has(compasso) ? 'sobe-desce' : 'quatro', acordes: trecho.slice(0, ACORDES).map(comForma) };
}

export function montarDedilhado(musicas: MusicaParaDedilhar[]): TreinoDeDedilhado {
  const comuns = COMUNS.map((nomes): SequenciaDeDedilhado => ({ musica: null, desenho: 'quatro', acordes: nomes.map((n) => comForma(simplificar(n, 'violao')!)) }));
  return { desenhos: DESENHOS, sequencias: [...musicas.flatMap((m) => daMusica(m) ?? []), ...comuns].slice(0, TOTAL) };
}
