import type { Batida, InstrumentoBatida } from '@mgb/contratos';
import type { AcordeNaBatida } from './batidas';
import { TEMPOS_DO_COMPASSO } from './batidas';
import { formasDaGuitarra } from './guitarra-nos-acordes';
import { acordesDoCompasso, entradasDosAcordes } from './improviso';
import { linhaDeBaixo } from './linha-de-baixo';
import { formasDoViolao } from './violao-nos-acordes';

/** Uma batida da biblioteca tocada nos acordes que a pessoa escreveu. Sem React, para poder testar. */

export type BatidaComAcordes = Batida & { acordes?: AcordeNaBatida[] };
type DeCordas = Exclude<InstrumentoBatida, 'bateria'>;
type NaMao = Pick<AcordeNaBatida, 'nome' | 'casas'>;

const mdc = (a: number, b: number): number => (b ? mdc(b, a % b) : a);

/** O acorde no instrumento. Nulo quando a mão não alcança. */
const NO_INSTRUMENTO: Record<DeCordas, (acordes: string[]) => (NaMao | null)[]> = {
  violao: (acordes) => formasDoViolao(acordes).map(({ nome, forma }) => forma && { nome, casas: forma }),
  guitarra: (acordes) => formasDaGuitarra(acordes, 'power').map((casas, i) => ({ nome: acordes[i]!, casas })),
  baixo: (acordes) => linhaDeBaixo(acordes, 'fundamental', '4/4').map(([n]) => n ? { nome: n.nome, casas: [4, 3, 2, 1].map((corda) => (corda === n.corda ? n.casa : null)) } : null),
};

/** `compassos` como `lerCompassos` devolve. A volta termina quando o desenho e os acordes terminam juntos. `semPosicao` são os acordes que ficaram de fora. */
export function batidaNosAcordes(b: Batida, compassos: string[], instrumento: DeCordas): { batida: BatidaComAcordes | null; semPosicao: string[] } {
  const nomes = [...new Set(compassos.flatMap(acordesDoCompasso))];
  const mao = new Map(NO_INSTRUMENTO[instrumento](nomes).map((m, i) => [nomes[i]!, m]));
  const semPosicao = nomes.filter((n) => !mao.get(n));
  const escritos = compassos.map((c) => acordesDoCompasso(c).flatMap((n) => mao.get(n) ?? [])).filter((c) => c.length);
  if (!escritos.length) return { batida: null, semPosicao };
  const porCompasso = TEMPOS_DO_COMPASSO[b.compasso];
  const doDesenho = b.tempos / porCompasso;
  const total = (doDesenho * escritos.length) / mdc(doDesenho, escritos.length);
  return {
    semPosicao,
    batida: {
      ...b, tempos: total * porCompasso,
      golpes: Array.from({ length: total / doDesenho }, (_, v) => b.golpes.map((g) => ({ ...g, tempo: v * b.tempos + g.tempo }))).flat(),
      acordes: Array.from({ length: total }, (_, n) => {
        const aqui = escritos[n % escritos.length]!;
        const entradas = entradasDosAcordes(aqui.length, porCompasso);
        return aqui.map((a, i) => ({ ...a, tempo: n * porCompasso + entradas[i]! }));
      }).flat(),
    },
  };
}
