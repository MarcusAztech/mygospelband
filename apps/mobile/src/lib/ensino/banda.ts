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
/** Uma batida que se repete a cada tantos tempos. */
export interface Desenho { tempos: number; golpes: { tempo: number }[] }
export interface AcordeNoTempo { nome: string; tempo: number; dura: number }

/** O fim do nome que `trechoDaMusica` dá a cada volta de uma parte repetida. */
const DA_VOLTA = /, \dª vez$/;

const temposDo = (compasso: CompassoExercicio) => { const m = medida(compasso); return m.passosPorCompasso / m.passosPorTempo; };

export const duracoesPossiveis = (compasso: CompassoExercicio): Duracao[] => (temposDo(compasso) % 2 ? [1, 2] : [0.5, 1, 2]);

/** A duração que mais se aproxima de fazer a sequência caber uma vez na parte. */
export function duracaoProvavel(acordes: number, compassos: number, compasso: CompassoExercicio): Duracao {
  const distancia = (d: Duracao) => Math.abs(Math.log2((acordes * d) / compassos));
  return duracoesPossiveis(compasso).reduce((m, d) => (distancia(d) < distancia(m) ? d : m));
}

/** Põe a nota na oitava que começa em `base`: assim a mão quase não anda de um acorde para o outro. */
const naOitava = (base: number, classe: number) => base + ((((classe - base) % 12) + 12) % 12);
/** Terço de tempo não é exato em ponto flutuante. */
const FOLGA = 0.01;
const GRAVE = 33;
const MEIO = 55;

/** Os tempos em que o desenho do baixo toca, recomeçando em cada parte. */
function temposDoDesenho(ex: Pick<Musica, 'tempos' | 'partes'>, { tempos, golpes }: Desenho): number[] {
  return ex.partes.flatMap((parte, i) => {
    const fim = ex.partes[i + 1]?.tempo ?? ex.tempos;
    return Array.from({ length: Math.ceil((fim - parte.tempo) / tempos) }, (_, v) => golpes.map((g) => parte.tempo + v * tempos + g.tempo)).flat()
      .filter((t) => t < fim - FOLGA);
  });
}

/** Onde cada acorde cai. A cifra não diz: vale a duração que a pessoa acertou para a parte ou a mais provável. */
export function acordesNoTempo(ex: Pick<Musica, 'compasso' | 'tempos' | 'partes'>, duracoes: Record<string, Duracao>): AcordeNoTempo[] {
  const porCompasso = temposDo(ex.compasso);
  return ex.partes.flatMap((parte, i) => {
    if (!parte.acordes?.length) return [];
    const nomes = parte.acordes;
    const fim = ex.partes[i + 1]?.tempo ?? ex.tempos;
    const guardada = duracoes[nomeDaParte(parte.nome)] ?? duracoes[parte.nome.replace(DA_VOLTA, '')];
    const passo = porCompasso * (guardada && duracoesPossiveis(ex.compasso).includes(guardada) ? guardada : duracaoProvavel(nomes.length, parte.compassos, ex.compasso));
    return Array.from({ length: Math.ceil((fim - parte.tempo) / passo) }, (_, k) => {
      const tempo = parte.tempo + k * passo;
      return { nome: nomes[k % nomes.length]!, tempo, dura: Math.min(passo, fim - tempo) };
    });
  });
}

/** `duracoes` vai pelo nome da parte, sem o "(1 de 2)". `doBaixo` é a batida que a pessoa escolheu; sem ela, o baixo toca a cada dois tempos. */
export function montarBanda(ex: Pick<Musica, 'compasso' | 'tempos' | 'partes'>, golpes: Musica['golpes'], duracoes: Record<string, Duracao>, doBaixo?: Desenho | null) {
  const porCompasso = temposDo(ex.compasso);
  const acordes = acordesNoTempo(ex, duracoes);

  const sons: Som[] = golpes.flatMap((g) => (g.peca ? [{ quem: 'bateria' as const, tempo: g.tempo, dura: 0, peca: g.peca }] : []));
  const semSom = new Set<string>();
  const passoDoBaixo = porCompasso % 2 ? porCompasso : 2;
  const desenho = doBaixo ? temposDoDesenho(ex, doBaixo) : null;
  for (const { nome, tempo, dura } of acordes) {
    const lido = lerAcorde(nome);
    if (!lido) { semSom.add(nome); continue; }
    sons.push({ quem: 'acordes', tempo, dura, notas: lido.intervalos.map((n) => naOitava(MEIO, lido.raiz + n)).sort((a, b) => a - b) });
    const fim = tempo + dura;
    const doAcorde = desenho?.filter((t) => t >= tempo - FOLGA && t < fim - FOLGA)
      ?? Array.from({ length: Math.ceil(dura / passoDoBaixo) }, (_, k) => tempo + k * passoDoBaixo);
    // Sem nota do desenho neste acorde, o baixo marca ao menos a troca.
    const entradas = doAcorde.length ? doAcorde : [tempo];
    entradas.forEach((t, k) => sons.push({ quem: 'baixo', tempo: t, dura: (entradas[k + 1] ?? fim) - t, notas: [naOitava(GRAVE, lido.baixo)] }));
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
