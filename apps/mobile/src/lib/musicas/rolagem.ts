/** Conta da cifra que rola sozinha. Sem React, para poder testar. */

export const RITMOS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2] as const;
export const RITMO_NORMAL = RITMOS.indexOf(1);
/** Música sem duração cadastrada: uns quatro minutos, o comum no louvor. */
const DURACAO_PADRAO = 240;

/** Pontos por segundo para chegar ao fim da folha junto com o fim da música. */
export const velocidade = (distancia: number, duracaoSegundos: number | null | undefined, ritmo: number) =>
  distancia <= 0 ? 0 : (distancia / Math.max(60, duracaoSegundos || DURACAO_PADRAO)) * (RITMOS[ritmo] ?? 1);

/** Próxima posição. Aba que ficou parada não dá um salto ao voltar. */
export const avancar = (y: number, fim: number, porSegundo: number, passouMs: number) =>
  Math.min(fim, y + porSegundo * (Math.min(passouMs, 250) / 1000));

/** Onde a folha para depois de uma pisada no pedal; null quando já acabou e é hora de trocar de música. */
export function virar(y: number, limite: number, tela: number, para: 'proxima' | 'anterior'): number | null {
  // Fica um pedaço do que já estava na tela, para o olho não se perder.
  const passo = tela * 0.8;
  if (para === 'proxima') return y >= limite - 4 ? null : Math.min(limite, y + passo);
  return y <= 4 ? null : Math.max(0, y - passo);
}
