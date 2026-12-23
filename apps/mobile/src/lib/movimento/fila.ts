/** Conta sem React Native, para poder testar. */

const PASSO = 45;
const ULTIMO = 7;
/** Depois disto a tela já "chegou": o que aparecer (consulta que voltou, parte que abriu) entra sem esperar. */
export const CHEGADA_MS = 500;

/** Espera de cada cartão para entrar: um depois do outro, e do oitavo em diante todos juntos, para ninguém ficar esperando. */
export const esperaNaFila = (ordem: number, desdeAChegada: number) => (desdeAChegada > CHEGADA_MS ? 0 : Math.min(ordem, ULTIMO) * PASSO);

/** O número que aparece enquanto ele sobe até o valor, desacelerando no fim. */
export const numeroNoTempo = (alvo: number, fracao: number) => {
  const f = Math.min(1, Math.max(0, fracao));
  return Math.round(alvo * (1 - (1 - f) ** 3));
};

export interface Particula { x: number; subida: number; giro: number; tamanho: number; tipo: number; atraso: number }

/** Notas da comemoração: espalhadas por igual, sem sorteio (a mesma festa sai igual em todo aparelho). */
export function particulas(quantas: number): Particula[] {
  return Array.from({ length: quantas }, (_, i) => {
    const lado = quantas === 1 ? 0 : (i / (quantas - 1)) * 2 - 1;
    const vario = (i * 7) % 5;
    return { x: lado * 150, subida: 110 + vario * 26 - Math.abs(lado) * 30, giro: (i % 2 ? 1 : -1) * (20 + vario * 14), tamanho: 16 + (vario % 3) * 5, tipo: i % 3, atraso: vario * 0.04 };
  });
}
