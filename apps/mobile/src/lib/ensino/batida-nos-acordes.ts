import type { Batida, InstrumentoBatida } from '@mgb/contratos';
import { type AcordeNaBatida, type ModoDeTocar, type SomDaBatida, sonsDoCompassoDaBatida, TEMPOS_DO_COMPASSO } from './batidas';
import { formasDaGuitarra } from './guitarra-nos-acordes';
import { acordesDoCompasso, entradasDosAcordes, juntarNoCompasso, sonsDoCompasso } from './improviso';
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

/** `tocados` são os compassos que sobraram, para a banda seguir os mesmos. */
export interface NosAcordes { batida: BatidaComAcordes | null; tocados: string[]; semPosicao: string[] }

/** `compassos` como `lerCompassos` devolve. A volta termina quando o desenho e os acordes terminam juntos. `semPosicao` são os acordes que ficaram de fora. */
export function batidaNosAcordes(b: Batida, compassos: string[], instrumento: DeCordas): NosAcordes {
  const nomes = [...new Set(compassos.flatMap(acordesDoCompasso))];
  const mao = new Map(NO_INSTRUMENTO[instrumento](nomes).map((m, i) => [nomes[i]!, m]));
  const semPosicao = nomes.filter((n) => !mao.get(n));
  const tocados = compassos.map((c) => juntarNoCompasso(acordesDoCompasso(c).filter((n) => mao.get(n)))).filter(Boolean);
  if (!tocados.length) return { batida: null, tocados, semPosicao };
  const escritos = tocados.map((c) => acordesDoCompasso(c).map((n) => mao.get(n)!));
  const porCompasso = TEMPOS_DO_COMPASSO[b.compasso];
  const doDesenho = b.tempos / porCompasso;
  const total = (doDesenho * escritos.length) / mdc(doDesenho, escritos.length);
  return {
    semPosicao, tocados,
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

/** O compasso `n` com bateria e baixo em volta. A marca dos tempos sai: a bateria já marca. No lugar do instrumento da pessoa, só o dela. */
export function sonsComABanda({ batida, tocados }: Pick<NosAcordes, 'batida' | 'tocados'>, instrumento: DeCordas, bpm: number, n: number, modo: ModoDeTocar): SomDaBatida[] {
  if (!batida) return [];
  return [
    ...sonsDoCompasso(tocados[n % tocados.length]!, bpm, batida.compasso, instrumento === 'baixo' ? 'baixo' : 'acordes'),
    ...sonsDoCompassoDaBatida(batida, instrumento, bpm, n, modo).filter((s) => 'nota' in s),
  ];
}
