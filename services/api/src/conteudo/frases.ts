import type { FraseDeOuvido, NivelOuvido, RodadaFrases } from '@mgb/contratos';
import { escalaDoTom } from './escalas.js';
import { type Embaralhar, sorteio } from './ouvido.js';

/*
 * Frases curtas para repetir de ouvido no instrumento: o passo entre reconhecer uma distância e tirar uma melodia.
 * São sorteadas na escala do tom, nunca copiadas de música. Sem banco: a mesma semente dá sempre a mesma rodada.
 */

const FRASES = 5;
/** Graus contados do zero (a tônica): 7 é a oitava dela, -1 a nota logo abaixo. */
const NIVEIS: Record<NivelOuvido, { notas: number; de: number; ate: number; salto: number; comeca: number[]; tons: string[] }> = {
  1: { notas: 3, de: 0, ate: 4, salto: 2, comeca: [0], tons: ['C', 'G', 'F', 'D'] },
  2: { notas: 4, de: 0, ate: 7, salto: 3, comeca: [0, 2, 4], tons: ['C', 'G', 'F', 'D', 'A', 'E', 'Bb'] },
  3: { notas: 5, de: -2, ate: 7, salto: 5, comeca: [0, 2, 4], tons: ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm', 'Bm', 'Gm'] },
};
const DO_CENTRAL = 60;
/** Tom acima de Sol desce uma oitava, para a frase não ficar aguda demais. */
const ATE_SOL = 7;
const resto = (n: number, m: number) => ((n % m) + m) % m;
const doAcorde = (grau: number) => [0, 2, 4].includes(resto(grau, 7));

/** Os graus da frase, um perto do outro, terminando numa nota do acorde do tom. */
function caminho({ notas, de, ate, salto, comeca }: (typeof NIVEIS)[NivelOuvido], embaralhar: Embaralhar): number[] {
  const graus = Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  const andar = (feito: number[]): number[] | null => {
    if (feito.length === notas) return doAcorde(feito.at(-1)!) ? feito : null;
    for (const g of embaralhar(graus)) {
      const passo = Math.abs(g - feito.at(-1)!);
      if (passo === 0 || passo > salto) continue;
      const pronto = andar([...feito, g]);
      if (pronto) return pronto;
    }
    return null;
  };
  return andar([embaralhar(comeca)[0]!])!;
}

function montarFrase(nivel: NivelOuvido, tom: string, embaralhar: Embaralhar): Omit<FraseDeOuvido, 'id'> {
  const { notas: escala } = escalaDoTom(tom, 'completa', 'teclado')!;
  const [{ classe, nome }] = escala as [(typeof escala)[number]];
  const tonica = DO_CENTRAL + classe - (classe > ATE_SOL ? 12 : 0);
  return {
    tom, tomFalado: `${nome} ${tom.endsWith('m') ? 'menor' : 'maior'}`,
    notas: caminho(NIVEIS[nivel], embaralhar).map((grau) => {
      const nota = escala[resto(grau, 7)]!;
      return { midi: tonica + resto(nota.classe - classe, 12) + 12 * Math.floor(grau / 7), nome: nota.nome };
    }),
  };
}

export function montarRodadaDeFrases(semente: number, nivel: NivelOuvido): RodadaFrases {
  const embaralhar = sorteio(semente);
  const { tons } = NIVEIS[nivel];
  const ordem = embaralhar(tons);
  const frases: FraseDeOuvido[] = [];
  const usadas = new Set<string>();
  while (frases.length < FRASES) {
    const frase = montarFrase(nivel, ordem[frases.length % ordem.length]!, embaralhar);
    const chave = JSON.stringify(frase.notas);
    if (usadas.has(chave)) continue;
    usadas.add(chave);
    frases.push({ id: `f${frases.length + 1}`, ...frase });
  }
  return { nivel, frases };
}
