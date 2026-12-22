import type { CompassoExercicio, Exercicio, PecaBateria } from '@mgb/contratos';
import { lerAcorde } from '../musicas/acorde';
import { medida } from './compasso';
import { nomeDaParte } from './trecho';

/*
 * Banda de apoio: bateria, baixo e acordes montados pelo app com o mapa e a cifra da igreja. Não é o arranjo
 * da gravação. A cifra não diz quando o acorde troca, então o app supõe e a pessoa acerta por parte.
 * Sem React, para poder testar.
 */

type Musica = Extract<Exercicio, { tipo: 'musica' }>;
export type Musico = 'bateria' | 'baixo' | 'acordes';
/** Quantos compassos dura cada acorde. */
export type Duracao = 0.5 | 1 | 2;
/** `tempo` e `dura` em tempos, a partir do começo. */
export interface Som { quem: Musico; tempo: number; dura: number; peca?: PecaBateria; notas?: number[] }
export interface AcordeNoTempo { nome: string; tempo: number; dura: number }

const temposDo = (compasso: CompassoExercicio) => { const m = medida(compasso); return m.passosPorCompasso / m.passosPorTempo; };

export const duracoesPossiveis = (compasso: CompassoExercicio): Duracao[] => (temposDo(compasso) % 2 ? [1, 2] : [0.5, 1, 2]);

/** A duração que mais se aproxima de fazer a sequência caber uma vez na parte. */
export function duracaoProvavel(acordes: number, compassos: number, compasso: CompassoExercicio): Duracao {
  const distancia = (d: Duracao) => Math.abs(Math.log2((acordes * d) / compassos));
  return duracoesPossiveis(compasso).reduce((m, d) => (distancia(d) < distancia(m) ? d : m));
}

/** Põe a nota na oitava que começa em `base`: assim a mão quase não anda de um acorde para o outro. */
const naOitava = (base: number, classe: number) => base + ((((classe - base) % 12) + 12) % 12);
const GRAVE = 33;
const MEIO = 55;

/** `duracoes` vai pelo nome da parte, sem o "(1 de 2)". */
export function montarBanda(ex: Pick<Musica, 'compasso' | 'tempos' | 'partes'>, golpes: Musica['golpes'], duracoes: Record<string, Duracao>) {
  const porCompasso = temposDo(ex.compasso);
  const acordes: AcordeNoTempo[] = ex.partes.flatMap((parte, i) => {
    if (!parte.acordes?.length) return [];
    const nomes = parte.acordes;
    const fim = ex.partes[i + 1]?.tempo ?? ex.tempos;
    const passo = porCompasso * (duracoes[nomeDaParte(parte.nome)] ?? duracaoProvavel(nomes.length, parte.compassos, ex.compasso));
    return Array.from({ length: Math.ceil((fim - parte.tempo) / passo) }, (_, k) => {
      const tempo = parte.tempo + k * passo;
      return { nome: nomes[k % nomes.length]!, tempo, dura: Math.min(passo, fim - tempo) };
    });
  });

  const sons: Som[] = golpes.flatMap((g) => (g.peca ? [{ quem: 'bateria' as const, tempo: g.tempo, dura: 0, peca: g.peca }] : []));
  const semSom = new Set<string>();
  const passoDoBaixo = porCompasso % 2 ? porCompasso : 2;
  for (const { nome, tempo, dura } of acordes) {
    const lido = lerAcorde(nome);
    if (!lido) { semSom.add(nome); continue; }
    sons.push({ quem: 'acordes', tempo, dura, notas: lido.intervalos.map((n) => naOitava(MEIO, lido.raiz + n)).sort((a, b) => a - b) });
    for (let t = 0; t < dura; t += passoDoBaixo) {
      sons.push({ quem: 'baixo', tempo: tempo + t, dura: Math.min(passoDoBaixo, dura - t), notas: [naOitava(GRAVE, lido.baixo)] });
    }
  }
  return { acordes, sons, semSom: [...semSom] };
}

/** O acorde que vale neste tempo (na contagem, o primeiro) e o próximo que muda. */
export function acordeAgora(acordes: AcordeNoTempo[], tempo: number): { agora: string; depois: string | null } | null {
  const i = Math.max(0, acordes.findLastIndex((a) => a.tempo <= tempo + 0.01));
  const agora = acordes[i];
  if (!agora) return null;
  return { agora: agora.nome, depois: acordes.slice(i + 1).find((a) => a.nome !== agora.nome)?.nome ?? null };
}
