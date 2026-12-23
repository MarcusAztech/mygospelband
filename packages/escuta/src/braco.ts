/** Onde pôr cada nota no braço do violão, da guitarra ou do contrabaixo, com a mão andando o mínimo. */

/** Da corda mais grave para a mais aguda, na altura que soa. */
export const AFINACOES = { violao: [40, 45, 50, 55, 59, 64], baixo: [28, 33, 38, 43] } as const;
/** `corda` 1 é a mais aguda. */
export interface LugarNoBraco { corda: number; casa: number }

const ULTIMA_CASA = 17;
const ABRE_A_MAO = 4;
const MAOS = Array.from({ length: ULTIMA_CASA - ABRE_A_MAO + 1 }, (_, i) => i + 1);

/** O jeito mais fácil de fazer as notas juntas com o indicador em `mao`, cada uma numa corda. `notas` da mais aguda para a mais grave. */
function comAMaoEm(mao: number, notas: readonly number[], afinacao: readonly number[]): { lugares: LugarNoBraco[]; custo: number } | null {
  const cordas = afinacao.length;
  let melhor: { lugares: LugarNoBraco[]; custo: number } | null = null;
  const tentar = (i: number, corda: number, lugares: LugarNoBraco[], custo: number) => {
    if (melhor && custo >= melhor.custo) return;
    if (i === notas.length) { melhor = { lugares, custo }; return; }
    for (let c = corda; c <= cordas - (notas.length - i) + 1; c += 1) {
      const casa = notas[i]! - afinacao[cordas - c]!;
      const solta = casa === 0;
      if (!solta && (casa < mao || casa > Math.min(mao + ABRE_A_MAO, ULTIMA_CASA))) continue;
      // Corda solta é de graça perto da ponta, e estranha lá em cima. A quinta casa da mão pede o dedo mínimo esticado.
      tentar(i + 1, c + 1, [...lugares, { corda: c, casa }], custo + (solta ? Math.max(0, mao - 4) * 0.3 : (casa - mao === ABRE_A_MAO ? 0.6 : 0)));
    }
  };
  tentar(0, 1, [], 0);
  return melhor;
}

/** Um lugar para cada nota de cada toque. No toque que não cabe na mão, a aguda sobra: costuma ser harmônico que a escuta tomou por nota. Nulo quando não sobra nenhuma. */
export function lugaresNoBraco(toques: readonly { em: number; notas: readonly number[] }[], afinacao: readonly number[]): (Map<number, LugarNoBraco> | null)[] {
  interface Passo { custo: number; antes: number; mao: number; lugares: LugarNoBraco[] }
  const saida: (Map<number, LugarNoBraco> | null)[] = toques.map(() => null);
  const cabem = toques.map((t, qual) => {
    let notas = [...new Set(t.notas)].filter((n) => n >= afinacao[0]!).sort((a, b) => b - a);
    const jeitos = () => MAOS.flatMap((mao) => { const j = comAMaoEm(mao, notas, afinacao); return j ? [{ mao, ...j }] : []; });
    let achados = notas.length ? jeitos() : [];
    while (!achados.length && notas.length > 1) { notas = notas.slice(1); achados = jeitos(); }
    return { qual, em: t.em, notas, jeitos: achados };
  }).filter((t) => t.jeitos.length);
  const passos: Passo[][] = [];
  cabem.forEach((t, i) => {
    // Com tempo de sobra, mudar a mão de lugar custa menos.
    const calma = i ? Math.sqrt(Math.max(0.25, t.em - cabem[i - 1]!.em)) : 1;
    passos.push(t.jeitos.map(({ mao, lugares, custo }) => {
      const base = custo + mao * 0.05;
      const antes = passos[i - 1];
      if (!antes) return { custo: base, antes: 0, mao, lugares };
      let [melhor, de] = [Infinity, 0];
      antes.forEach((a, j) => { const v = a.custo + (a.mao === mao ? 0 : 0.6 + Math.abs(a.mao - mao) * 0.35) / calma; if (v < melhor) { melhor = v; de = j; } });
      return { custo: base + melhor, antes: de, mao, lugares };
    }));
  });
  let j = (passos.at(-1) ?? []).reduce((m, x, i, l) => (x.custo < l[m]!.custo ? i : m), 0);
  for (let i = passos.length - 1; i >= 0; i -= 1) {
    const p = passos[i]![j]!;
    saida[cabem[i]!.qual] = new Map(cabem[i]!.notas.map((n, k) => [n, p.lugares[k]!]));
    j = p.antes;
  }
  return saida;
}
