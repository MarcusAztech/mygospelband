import type { Roteiro } from './canto';

/** `t` em segundos, na linha do tempo do roteiro. `cents` é a distância até a nota pedida, em qualquer oitava. */
export interface LeituraDoCanto { t: number; cents: number }
export interface Caixa { indice: number; x: number; y: number; largura: number; altura: number }

/** Semitons de folga em cima e embaixo das notas pedidas. */
const FOLGA = 2;
/** Espaço entre uma nota e a seguinte, como parte do tempo cantado. */
const RESPIRO = 0.02;
const BURACO_S = 0.15;
const VIZINHAS = 2;
/** Salto maior que este é a leitura trocando de oitava, e não a voz. */
const TROCA_DE_OITAVA = 600;

const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

/** O que era para cantar (caixas) e o que saiu (linhas). O tempo de escutar entre as notas não aparece. */
export function desenhoDoCanto(notas: number[], janelas: Roteiro['janelas'], leituras: LeituraDoCanto[][], tolerancia: number, quadro: { largura: number; altura: number }) {
  const teto = Math.max(...notas) + FOLGA, chao = Math.min(...notas) - FOLGA;
  const porSemitom = quadro.altura / (teto - chao);
  const cantado = janelas.reduce((s, j) => s + j.ate - j.de, 0);
  const respiro = cantado * RESPIRO;
  const porSegundo = quadro.largura / (cantado + respiro * (janelas.length - 1));
  const y = (midi: number) => Math.max(0, Math.min(quadro.altura, (teto - midi) * porSemitom));

  const caixas: Caixa[] = [];
  const tracos: { x: number; y: number }[][] = [];
  let antes = 0;
  for (const { indice, de, ate } of janelas) {
    const nota = notas[indice]!;
    const x = antes * porSegundo;
    const cima = y(nota + tolerancia / 100);
    caixas.push({ indice, x, y: cima, largura: (ate - de) * porSegundo, altura: y(nota - tolerancia / 100) - cima });
    const lidas = leituras[indice] ?? [];
    // A mediana das vizinhas tira o salto solto que o microfone às vezes dá.
    const cents = lidas.map((_, i) => mediana(lidas.slice(Math.max(0, i - VIZINHAS), i + VIZINHAS + 1).map((l) => l.cents)));
    lidas.forEach(({ t }, i) => {
      if (!i || t - lidas[i - 1]!.t > BURACO_S || Math.abs(cents[i]! - cents[i - 1]!) > TROCA_DE_OITAVA) tracos.push([]);
      tracos.at(-1)!.push({ x: x + (t - de) * porSegundo, y: y(nota + cents[i]! / 100) });
    });
    antes += ate - de + respiro;
  }
  return { caixas, tracos };
}
