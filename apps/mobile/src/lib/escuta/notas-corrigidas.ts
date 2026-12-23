import type { Analise, Nota } from '@mgb/escuta';

/**
 * As notas que a pessoa corrigiu de ouvido, à parte do que o app ouviu (como em acertos.ts). Guarda quanto a nota andou,
 * e não a nota: assim vale também com a gravação em outro tom.
 */
export type Linha = 'solo' | 'voz' | 'baixo';
export interface NotaMudada { quem: Linha; /** Quando a nota começa, em segundos. */ em: number; /** Semitons. Zero é nota conferida, e nulo é nota que não existe. */ muda: number | null }

/** Ao ouvir a gravação de novo, a nota pode começar um pouco antes ou depois. */
const PERTO = 0.04;
const eEla = (m: NotaMudada, quem: Linha, em: number) => m.quem === quem && Math.abs(m.em - em) < PERTO;
const noPedaco = (m: NotaMudada, quem: Linha, de: number, ate: number) => m.quem === quem && m.em > de - 0.06 && m.em < ate;

export function mudarNota(mudadas: readonly NotaMudada[], quem: Linha, em: number, semitons: number | null): NotaMudada[] {
  const antes = mudadas.find((m) => eEla(m, quem, em));
  return [...mudadas.filter((m) => m !== antes), { quem, em: antes?.em ?? em, muda: semitons === null ? null : (antes?.muda ?? 0) + semitons }];
}
export const temNotaMudada = (mudadas: readonly NotaMudada[], quem: Linha, de: number, ate: number): boolean => mudadas.some((m) => noPedaco(m, quem, de, ate));
export const desfazerNotas = (mudadas: readonly NotaMudada[], quem: Linha, de: number, ate: number): NotaMudada[] => mudadas.filter((m) => !noPedaco(m, quem, de, ate));

export function comNotas(a: Analise, mudadas: readonly NotaMudada[]): Analise {
  if (!mudadas.length) return a;
  const certas = (quem: Linha, notas: Nota[]) => notas.flatMap((n) => {
    const m = mudadas.find((x) => eEla(x, quem, n.em));
    if (!m) return [n];
    return m.muda === null ? [] : [{ ...n, nota: n.nota + m.muda, certeza: 1 }];
  });
  return {
    ...a,
    solos: a.solos && a.solos.map((s) => ({ ...s, notas: certas('solo', s.notas) })),
    voz: a.voz && certas('voz', a.voz),
    baixo: a.baixo && certas('baixo', a.baixo),
  };
}
