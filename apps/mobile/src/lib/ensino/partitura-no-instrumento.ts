import { tr } from '@/lib/idioma';
import type { Partitura } from '@mgb/escuta';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Momento, Quadro } from './aula-no-instrumento';
import type { SomDaBatida } from './batidas';
import type { Posicao } from './braco';
import type { OndeVer } from './onde-ver';
import { minutos } from './solo-no-instrumento';

/** A partitura de uma gravação em pedaços pequenos, no instrumento de quem lê. Sem React, para poder testar. */

/** `de` e `ate` são posições na lista de compassos; `ate` já é do pedaço seguinte. */
export interface TrechoDaPartitura { de: number; ate: number; /** A parte da música em que ele está. */ parte: string | null }
export type MaoNaPartitura = 'duas' | 'direita' | 'esquerda';

/** Mais que isso não se guarda na mão de uma vez. */
const COMPASSOS = 2;

/** Uma parte nova começa pedaço novo. */
export function trechosDaPartitura(p: Pick<Partitura, 'compassos'>): TrechoDaPartitura[] {
  const trechos: TrechoDaPartitura[] = [];
  p.compassos.forEach(({ parte }, i) => {
    const antes = trechos.at(-1);
    if (antes && !parte && i - antes.de < COMPASSOS) antes.ate = i + 1;
    else trechos.push({ de: i, ate: i + 1, parte: parte ?? antes?.parte ?? null });
  });
  return trechos;
}

export const dizerTrecho = ({ de, ate }: TrechoDaPartitura, total: number) =>
  `${ate - de === 1 ? tr('Compasso {0}', de + 1) : tr('Compassos {0} e {1}', de + 1, ate)}${tr(' de {0}', total)}`;

/** O primeiro pedaço de cada parte. `valor` é a posição dele na lista. */
export function partesParaIr(p: Pick<Partitura, 'compassos'>, trechos: TrechoDaPartitura[]): { valor: string; rotulo: string }[] {
  const comecos = trechos.flatMap(({ de }, i) => { const { parte, em } = p.compassos[de]!; return parte ? [{ i, parte, em }] : []; });
  return comecos.map(({ i, parte, em }) => ({ valor: String(i), rotulo: comecos.filter((c) => c.parte === parte).length > 1 ? `${parte}, ${minutos(Math.max(0, em))}` : parte }));
}

/** Quando o pedaço soa na gravação, em segundos. A partitura pode ter compasso antes do começo do som. */
export const naGravacaoDe = (p: Pick<Partitura, 'compassos'>, { de, ate }: Pick<TrechoDaPartitura, 'de' | 'ate'>) =>
  ({ de: Math.max(0, p.compassos[de]!.em), ate: p.compassos[ate - 1]!.ate });

/** `em` e `dura` em segundos da gravação, já no tempo certo. `pauta` 1 é a da mão esquerda. */
export interface NotaTocada { nota: number; em: number; dura: number; pauta: number; braco: Posicao | undefined }

/** O que a mão ataca. A nota ligada só dura mais. */
export function notasTocadas(p: Pick<Partitura, 'claves' | 'compassos'>): NotaTocada[] {
  return p.claves.flatMap((_, pauta) => {
    const tocadas: NotaTocada[] = [];
    /** As que seguem soando na figura seguinte. */
    let presas = new Map<number, NotaTocada>();
    for (const c of p.compassos) {
      const passo = (c.ate - c.em) / c.pautas[pauta]!.reduce((s, f) => s + f.dura, 0);
      for (const f of c.pautas[pauta]!) {
        const seguem = new Map<number, NotaTocada>();
        for (const { midi, liga, braco } of f.notas) {
          let tocada = presas.get(midi);
          if (tocada) tocada.dura += f.dura * passo;
          else tocadas.push(tocada = { nota: midi, em: c.em + f.em * passo, dura: f.dura * passo, pauta, braco: braco && { corda: braco.corda, casa: braco.casa } });
          if (liga) seguem.set(midi, tocada);
        }
        presas = seguem;
      }
    }
    return tocadas;
  });
}

/** As contas de tempo deixam sobras minúsculas, que separariam notas que soam juntas. */
const semSobra = (s: number) => Math.round(s * 1000) / 1000;
const iguais = (a: Posicao, b: Posicao) => a.corda === b.corda && a.casa === b.casa;

/** Nulo quando não há nada para tocar no pedaço. */
export function quadroDoTrecho(p: Pick<Partitura, 'claves' | 'compassos'>, trecho: Pick<TrechoDaPartitura, 'de' | 'ate'>, onde: Exclude<OndeVer, 'nome'>, mao: MaoNaPartitura): Quadro | null {
  const comeco = p.compassos[trecho.de]!.em, fim = p.compassos[trecho.ate - 1]!.ate;
  const notas = notasTocadas(p)
    .map((n) => ({ ...n, em: semSobra(n.em - comeco), dura: semSobra(Math.min(n.em + n.dura, fim) - n.em) }))
    // No braço, sem casa é a que não cabe na mão com as outras.
    .filter((n) => n.em >= 0 && n.em < semSobra(fim - comeco) && (mao === 'duas' || n.pauta === (mao === 'direita' ? 0 : 1)) && (onde === 'teclado' || n.braco))
    .sort((a, b) => a.em - b.em || a.nota - b.nota);
  if (!notas.length) return null;
  const ataques = [...new Set(notas.map((n) => n.em))];
  const umaPorVez = ataques.length === notas.length;
  const soando = (em: number) => notas.filter((n) => n.em <= em && semSobra(n.em + n.dura) > em).sort((a, b) => a.nota - b.nota);
  const sons = notas.map(({ nota, em, dura }): SomDaBatida => ({ nota, em, dura, volume: 0.6 / Math.max(2, soando(em).length) }));
  const comum = { rotulo: tr('O pedaço'), sons, volta: semSobra(fim - comeco) };
  if (onde === 'teclado') {
    return { ...comum, desenho: { tipo: 'teclas', notas: [...new Set(notas.map((n) => n.nota))].sort((a, b) => a - b) }, momentos: ataques.map((em): Momento => ({ em, notas: soando(em).map((n) => n.nota) })) };
  }
  const lugares = notas.map((n) => n.braco!);
  return {
    ...comum,
    desenho: { tipo: 'braco', afinacao: onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO, posicoes: lugares.filter((l, i) => lugares.findIndex((x) => iguais(x, l)) === i) },
    ...(umaPorVez ? { onde: lugares } : { momentos: ataques.map((em): Momento => ({ em, posicoes: notas.filter((n) => n.em === em).map((n) => n.braco!) })) }),
  };
}
