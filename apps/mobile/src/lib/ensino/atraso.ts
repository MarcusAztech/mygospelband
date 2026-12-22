/** Quanto o som demora a chegar ao ouvido neste aparelho, medido pela pessoa batendo junto com o clique. Sem som nem tela. */

export const ATRASO_MAXIMO = 500;
/** Até aqui a correção dos exercícios já perdoa: melhor não mexer do que corrigir o jeito da pessoa. */
const SEM_AJUSTE = 40;
/** Quem bate junto costuma adiantar um pouco; mais do que isso, o toque é do clique anterior, que chegou tarde. */
const ADIANTADO = 200;
/** Balanço normal da mão em volta do próprio tempo. */
const BALANCO = 45;

export type MedidaDoAtraso = { tipo: 'atrasa' | 'na-hora' | 'torto' | 'poucos'; ms: number };

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  return (o[Math.floor((o.length - 1) / 2)]! + o[Math.floor(o.length / 2)]!) / 2;
};

/** `inicio`: hora do primeiro dos `cliques`, no mesmo relógio dos toques. */
export function medirAtraso(toques: number[], inicio: number, intervalo: number, cliques: number): MedidaDoAtraso {
  const porClique = new Map<number, number>();
  for (const t of toques) {
    const i = Math.floor((t - inicio + ADIANTADO) / intervalo);
    if (i >= 0 && i < cliques && !porClique.has(i)) porClique.set(i, t - inicio - i * intervalo);
  }
  const atrasos = [...porClique.values()];
  if (atrasos.length < (cliques * 2) / 3) return { tipo: 'poucos', ms: 0 };
  const meio = mediana(atrasos);
  if (mediana(atrasos.map((a) => Math.abs(a - meio))) > BALANCO) return { tipo: 'torto', ms: 0 };
  return meio <= SEM_AJUSTE ? { tipo: 'na-hora', ms: 0 } : { tipo: 'atrasa', ms: Math.min(ATRASO_MAXIMO, Math.round(meio)) };
}

/** O que ficou guardado, ou zero se não há nada que preste. */
export function lerAtraso(texto: string | null): number {
  const n = Number(texto);
  return Number.isFinite(n) ? Math.max(0, Math.min(ATRASO_MAXIMO, Math.round(n))) : 0;
}
