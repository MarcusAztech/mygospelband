import type { RodadaLigar, TrocaParaLigar } from '@mgb/contratos';
import { AFINACAO_BAIXO } from './cordas.js';
import { classeDe, grausDoTom } from './graus.js';
import { type AcordeDaCifra, noBaixo, trechoSimples } from './treino.js';

/** Notas de passagem no baixo: o que tocar antes do tempo 1 para chegar no acorde seguinte andando, e não pulando. */

export interface MusicaParaLigar { titulo: string; tom: string; acordes: string[] }

const TOTAL = 3;
const ACORDES = 4;
const COMUNS = [{ tom: 'C', acordes: ['C', 'Am', 'F', 'G'] }, { tom: 'G', acordes: ['G', 'D', 'Em', 'C'] }, { tom: 'Am', acordes: ['Am', 'F', 'C', 'G'] }];

const SOLFEJO: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const falar = (nota: string) => SOLFEJO[nota[0]!]! + nota.slice(1).replace('b', '♭');
/** Fora da escala, a nota que sobe até a chegada se escreve com sustenido, e a que desce, com bemol. */
const SUBINDO = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DESCENDO = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function noBraco({ nome, raiz, texto }: AcordeDaCifra): TrocaParaLigar['de'] {
  const lugar = noBaixo(raiz);
  return { acorde: texto, nome: falar(nome), ...lugar, nota: AFINACAO_BAIXO[AFINACAO_BAIXO.length - lugar.corda]! + lugar.casa };
}

function ligar(de: AcordeDaCifra, para: AcordeDaCifra, escala: Map<number, string>): TrocaParaLigar {
  const chegada = noBraco(para);
  const ligacoes = [-2, -1, 1, 2].flatMap((distancia) => {
    const classe = (para.raiz + distancia + 12) % 12;
    const daEscala = escala.get(classe);
    // Meio tom puxa para a chegada em qualquer tom. Um tom inteiro fora da escala só soa errado.
    if (classe === de.raiz || (!daEscala && Math.abs(distancia) === 2)) return [];
    return { nome: falar(daEscala ?? (distancia < 0 ? SUBINDO : DESCENDO)[classe]!), nota: chegada.nota + distancia, distancia };
  });
  return { de: noBraco(de), para: chegada, ligacoes };
}

function sequencia(musica: string | null, tom: string, cifra: string[]): RodadaLigar['sequencias'][number] | null {
  const graus = grausDoTom(tom)?.graus;
  const acordes = trechoSimples(cifra, 'baixo')?.slice(0, ACORDES);
  if (!graus || !acordes) return null;
  const escala = new Map(graus.map((g) => { const nota = /^[A-G][#b]?/.exec(g.acorde)![0]; return [classeDe(nota), nota] as const; }));
  const trocas = acordes.slice(1).map((para, i) => ({ de: acordes[i]!, para }))
    // A meio tom de distância uma nota já leva à outra: não há o que pôr no meio.
    .filter(({ de, para }) => ![1, 11].includes((para.raiz - de.raiz + 12) % 12));
  return trocas.length ? { musica, tom, trocas: trocas.map(({ de, para }) => ligar(de, para, escala)) } : null;
}

export function montarLigacoes(musicas: MusicaParaLigar[]): RodadaLigar {
  const todas = [...musicas.map((m) => sequencia(m.titulo, m.tom, m.acordes)), ...COMUNS.map((c) => sequencia(null, c.tom, c.acordes))];
  return { afinacao: AFINACAO_BAIXO, sequencias: todas.filter((s) => s !== null).slice(0, TOTAL) };
}
