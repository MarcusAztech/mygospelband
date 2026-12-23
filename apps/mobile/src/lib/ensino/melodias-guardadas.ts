import { guardarComNome } from './guardar-com-nome';
import { CABEM, type NoTempo } from './melodia-cantada';

/** As melodias que a pessoa cantou e guardou com nome neste aparelho: só as notas e o tempo delas, nunca o som. */
export interface MelodiaGuardada { nome: string; notas: number[]; ritmo: NoTempo[] }

export const MAXIMO_DE_MELODIAS = 30;

export const guardarMelodia = (lista: MelodiaGuardada[], nova: MelodiaGuardada) => guardarComNome(lista, nova, MAXIMO_DE_MELODIAS);

export const escreverMelodias = (lista: MelodiaGuardada[]) => JSON.stringify(lista.map(({ nome, notas, ritmo }) => ({ nome, notas, ritmo: ritmo.map(({ em, ate }) => ({ em: Math.round(em), ate: Math.round(ate) })) })));

const ehNota = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 127;

const ehRitmo = (r: unknown, quantas: number): r is NoTempo[] => Array.isArray(r) && r.length === quantas
  && r.every((x: Partial<NoTempo> | null, i) => Number.isFinite(x?.em) && Number.isFinite(x?.ate) && x!.ate! >= x!.em! && (!i || x!.em! >= r[i - 1].em));

export function lerMelodias(texto: string | null): MelodiaGuardada[] {
  try {
    const lido: unknown = JSON.parse(texto ?? '[]');
    if (!Array.isArray(lido)) return [];
    return lido.flatMap((g: Partial<MelodiaGuardada> | null) =>
      (typeof g?.nome === 'string' && Array.isArray(g.notas) && g.notas.length > 0 && g.notas.length <= CABEM && g.notas.every(ehNota) && ehRitmo(g.ritmo, g.notas.length) ? [{ nome: g.nome, notas: g.notas, ritmo: g.ritmo }] : []));
  } catch {
    return [];
  }
}
