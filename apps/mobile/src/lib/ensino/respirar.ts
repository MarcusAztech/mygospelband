import { tr } from '@/lib/idioma';
/** Exercício de fôlego para quem canta: puxar o ar, soltar em "sss" por igual e descansar. Um número por segundo. */

export type NivelDeFolego = 'curto' | 'medio' | 'longo';
/** Segundos soltando o ar em cada volta. */
export const NIVEIS_DE_FOLEGO: Record<NivelDeFolego, { nome: string; soltar: number[] }> = {
  curto: { nome: tr('Começando'), soltar: [6, 8, 8, 10] },
  medio: { nome: tr('No meio'), soltar: [8, 12, 12, 16] },
  longo: { nome: tr('Frases longas'), soltar: [12, 16, 16, 20] },
};
const PUXAR = 4;
/** Respiração normal entre uma volta e outra: sem isso, dá tontura. */
const DESCANSAR = 5;

export interface Fase { tipo: 'puxe' | 'solte' | 'descanse'; em: number; dura: number }

export function roteiroDoFolego(nivel: NivelDeFolego): Fase[] {
  let em = 0;
  const fases = NIVEIS_DE_FOLEGO[nivel].soltar.flatMap((solta) => ([['puxe', PUXAR], ['solte', solta], ['descanse', DESCANSAR]] as const).map(([tipo, dura]) => {
    const fase = { tipo, em, dura };
    em += dura;
    return fase;
  }));
  return fases.slice(0, -1);
}

/** Em que fase está e que número contar, de 1 em diante. Nulo quando acabou. */
export function faseEm(fases: Fase[], t: number): { fase: number; conta: number } | null {
  const fase = fases.findIndex((f) => t < f.em + f.dura);
  return fase < 0 ? null : { fase, conta: Math.max(1, Math.floor(t - fases[fase]!.em) + 1) };
}

const NOTA = { puxe: 72, solte: 65, descanse: 60 };
const FIM = 72;

export function sonsDoFolego(fases: Fase[]): { nota: number; em: number; dura: number; volume: number }[] {
  const fim = fases.at(-1)!;
  return [...fases.map((f) => ({ nota: NOTA[f.tipo], em: f.em, dura: 0.5, volume: 0.15 })), { nota: FIM, em: fim.em + fim.dura, dura: 1, volume: 0.15 }];
}
