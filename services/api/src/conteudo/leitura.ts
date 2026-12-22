import { type Clave, type ExercicioLeitura, midiEscrito, type NivelOuvido, nomeEscrito, type NotaEscrita, type RodadaLeitura } from '@mgb/contratos';
import { type Embaralhar, sorteio } from './ouvido.js';

/*
 * Treino de leitura na pauta. As notas andam perto umas das outras, como numa melodia,
 * e cada nível abre o alcance: cinco notas, as duas claves, linhas suplementares com acidentes.
 */

type Faixa = [de: number, ate: number];
const NIVEIS: Record<NivelOuvido, { sol: Faixa; fa: Faixa; salto: number; claves: Clave[]; acidentes: boolean }> = {
  1: { sol: [28, 32], fa: [21, 28], salto: 2, claves: ['sol', 'sol', 'sol', 'sol', 'sol', 'sol'], acidentes: false },
  2: { sol: [28, 35], fa: [21, 28], salto: 3, claves: ['sol', 'sol', 'fa', 'fa', 'sol', 'fa'], acidentes: false },
  3: { sol: [26, 40], fa: [16, 30], salto: 5, claves: ['sol', 'sol', 'fa', 'fa', 'sol', 'fa'], acidentes: true },
};
const TIPOS = ['nomear', 'tocar', 'tocar', 'nomear', 'tocar', 'tocar'] as const;

const lugares = ([de, ate]: Faixa) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
const natural = (passo: number): NotaEscrita => ({ passo, acidente: 0 });

/** Sustenido ou bemol, só quando cai numa tecla preta. */
function comAcidente(passo: number, embaralhar: Embaralhar): NotaEscrita {
  return embaralhar(([1, -1] as const).map((acidente) => ({ passo, acidente })))
    .find((n) => [1, 3, 6, 8, 10].includes(midiEscrito(n) % 12))!;
}

/** Quatro lugares diferentes, cada um perto do anterior. */
function caminho(faixa: Faixa, salto: number, embaralhar: Embaralhar): number[] {
  const andar = (feito: number[]): number[] | null => {
    if (feito.length === 4) return feito;
    for (const p of embaralhar(lugares(faixa))) {
      if (feito.includes(p) || (feito.length && Math.abs(p - feito.at(-1)!) > salto)) continue;
      const resto = andar([...feito, p]);
      if (resto) return resto;
    }
    return null;
  };
  return andar([])!;
}

/** Seis exercícios: dois de dar o nome e quatro de tocar. A partir do nível 2, metade é na clave de fá. */
export function montarRodadaDeLeitura(semente: number, nivel: NivelOuvido): RodadaLeitura {
  const embaralhar = sorteio(semente);
  const { salto, claves, acidentes, ...faixas } = NIVEIS[nivel];
  const usados = new Set<string>();

  const montar = (id: string, tipo: ExercicioLeitura['tipo'], clave: Clave): ExercicioLeitura => {
    if (tipo === 'nomear') {
      const passo = embaralhar(lugares(faixas[clave]))[0]!;
      const nota = acidentes && embaralhar([true, false])[0] ? comAcidente(passo, embaralhar) : natural(passo);
      const certa = nomeEscrito(nota);
      // As erradas são as vizinhas: é nelas que se erra por uma linha.
      const vizinhas = [1, -1, 2, -2].map((d) => nomeEscrito({ passo: passo + d, acidente: 0 }));
      const outras = [...(nota.acidente ? [nomeEscrito(natural(passo))] : []), ...embaralhar(vizinhas)];
      return { id, tipo, clave, nota, opcoes: embaralhar([certa, ...outras.slice(0, 3)]) };
    }
    const passos = caminho(faixas[clave], salto, embaralhar);
    const alteradas = acidentes ? embaralhar([0, 1, 2, 3]).slice(0, embaralhar([1, 2])[0]) : [];
    return { id, tipo, clave, notas: passos.map((p, i) => (alteradas.includes(i) ? comAcidente(p, embaralhar) : natural(p))) };
  };

  const exercicios = TIPOS.map((tipo, i) => {
    for (;;) {
      const ex = montar(`l${i + 1}`, tipo, claves[i]!);
      const chave = JSON.stringify([ex.clave, ex.tipo === 'tocar' ? ex.notas : ex.nota]);
      if (usados.has(chave)) continue;
      usados.add(chave);
      return ex;
    }
  });
  return { nivel, exercicios };
}
