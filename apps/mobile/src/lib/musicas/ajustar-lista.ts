import { lerTom, NOTAS } from '../tom';

/** Ajustes na lista inteira do repertório. Sem React, para poder testar. */

const casa = (nota: string) => (NOTAS as readonly string[]).indexOf(nota);

/** "G" e -1 → "F#". Tom que o app não entende fica como está. */
export function moverTom(tom: string, semitons: number): string {
  const t = lerTom(tom);
  if (!t || casa(t.nota) < 0) return tom;
  return `${NOTAS[(((casa(t.nota) + semitons) % 12) + 12) % 12]}${t.menor ? 'm' : ''}`;
}

/** O tom em que a banda está nesta parte: o da música, mais o que ele já mudou até aqui no arranjo do culto. */
export const tomNaParte = (tom: string, partes: { mudaTom?: number }[], parte: number): string =>
  moverTom(tom, partes.slice(0, parte + 1).reduce((soma, p) => soma + (p.mudaTom ?? 0), 0));

/** Sem um dos tons não dá para saber: vale o meio do caminho. */
const SEM_TOM = 3;

/** Distância no ciclo das quintas, de 0 (mesmas notas) a 6. Tom menor conta como o maior relativo. */
export function distancia(a: string, b: string): number {
  const [x, y] = [lerTom(a), lerTom(b)];
  if (!x || !y || casa(x.nota) < 0 || casa(y.nota) < 0) return SEM_TOM;
  const maior = (t: { nota: string; menor: boolean }) => casa(t.nota) + (t.menor ? 3 : 0);
  // Cada quinta anda 7 semitons; multiplicar por 7 dá quantas quintas separam os dois.
  const quintas = ((((maior(x) - maior(y)) * 7) % 12) + 12) % 12;
  return Math.min(quintas, 12 - quintas);
}

const total = (tons: { tom: string }[]) => tons.slice(1).reduce((s, t, n) => s + distancia(tons[n]!.tom, t.tom), 0);

/**
 * Muda de lugar só as músicas do meio, para uma passar para a outra com menos mudança de tom.
 * A primeira e a última ficam: são escolhas de quem monta o culto. Nulo quando já está bom.
 */
export function aproximarTons<T extends { tom: string }>(itens: T[]): T[] | null {
  let melhor = itens;
  for (;;) {
    let proxima: T[] | null = null;
    for (let de = 1; de < itens.length - 1; de += 1) {
      for (let para = 1; para < itens.length - 1; para += 1) {
        if (de === para) continue;
        const tentativa = [...melhor];
        tentativa.splice(para, 0, ...tentativa.splice(de, 1));
        if (total(tentativa) < total(proxima ?? melhor)) proxima = tentativa;
      }
    }
    if (!proxima) return melhor === itens ? null : melhor;
    melhor = proxima;
  }
}
