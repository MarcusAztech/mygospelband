import { tr } from '@/lib/idioma';
/* Contas do afinador e do metrônomo avulsos, sem React, para poder testar. */

import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';

export const TOLERANCIA_CENTS = 5;
export const BPM_MINIMO = 40;
export const BPM_MAXIMO = 220;

export interface Afinacao { valor: string; rotulo: string; notas: number[] }

const descer = (notas: number[], semitons: number) => notas.map((n) => n - semitons);

/** As afinações do afinador, por instrumento, da corda mais grossa para a mais fina. A primeira é a comum. */
export const AFINACOES: Record<'violao' | 'baixo', Afinacao[]> = {
  violao: [
    { valor: 'comum', rotulo: tr('Comum'), notas: AFINACAO_VIOLAO },
    { valor: 'meio', rotulo: tr('Meio tom abaixo'), notas: descer(AFINACAO_VIOLAO, 1) },
    { valor: 'um', rotulo: tr('Um tom abaixo'), notas: descer(AFINACAO_VIOLAO, 2) },
    { valor: 're', rotulo: tr('6ª corda em Ré'), notas: [AFINACAO_VIOLAO[0]! - 2, ...AFINACAO_VIOLAO.slice(1)] },
  ],
  baixo: [
    { valor: 'comum', rotulo: '4 cordas', notas: AFINACAO_BAIXO },
    { valor: 'cinco', rotulo: '5 cordas', notas: [23, ...AFINACAO_BAIXO] },
    { valor: 'meio', rotulo: tr('4 cordas, meio tom abaixo'), notas: descer(AFINACAO_BAIXO, 1) },
  ],
};

/** O golpe `n` de um metrônomo que divide cada pulso em partes: em que pulso está e como soa. */
export function golpeDoMetronomo(n: number, pulsos: number, partes: number): { pulso: number; tipo: 'forte' | 'pulso' | 'meio' } {
  const pulso = Math.floor(n / partes) % pulsos;
  return { pulso, tipo: n % partes ? 'meio' : pulso === 0 ? 'forte' : 'pulso' };
}

/** A nota mais perto da frequência e quanto falta em cents (negativo: baixa). Com `cordas`, só valem elas. */
export function lerAfinacao(hz: number, cordas: number[] | null): { nota: number; cents: number } {
  const midi = 69 + 12 * Math.log2(hz / 440);
  const nota = cordas ? cordas.reduce((m, c) => (Math.abs(c - midi) < Math.abs(m - midi) ? c : m)) : Math.round(midi);
  return { nota, cents: (midi - nota) * 100 };
}

const LEITURAS = 5;
const SEGURAR_MS = 1000;

/** Mediana das últimas leituras: tira os saltos soltos de oitava e segura a nota enquanto a corda some. */
export function criarSuavizador() {
  let ultimas: number[] = [];
  let ouvidaEm = -Infinity;
  return (t: number, hz: number | null): number | null => {
    if (t - ouvidaEm > SEGURAR_MS) ultimas = [];
    if (hz !== null) { ultimas = [...ultimas, hz].slice(-LEITURAS); ouvidaEm = t; }
    return ultimas.length ? [...ultimas].sort((a, b) => a - b)[Math.floor(ultimas.length / 2)]! : null;
  };
}

export const limitarBpm = (bpm: number) => Math.max(BPM_MINIMO, Math.min(BPM_MAXIMO, Math.round(bpm)));

/** Intervalo maior que isto (mais lento que 40) é outra tentativa. */
const PAUSA_MS = 2000;
const TOQUES = 8;

/** Andamento de quem bate o tempo na tela, pelos últimos toques seguidos. Nulo com menos de dois. */
export function batidasDosToques(instantes: number[]): number | null {
  const corte = instantes.findLastIndex((t, i) => i > 0 && t - instantes[i - 1]! > PAUSA_MS);
  const valem = instantes.slice(Math.max(corte, 0)).slice(-TOQUES);
  if (valem.length < 2) return null;
  return limitarBpm((60_000 * (valem.length - 1)) / (valem.at(-1)! - valem[0]!));
}
