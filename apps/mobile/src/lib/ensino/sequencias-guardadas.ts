import { type CompassoDaBanda, TEMPOS } from './improviso';

/** As sequências que a pessoa guardou neste aparelho, sem tela nem armazenamento. */
export interface SequenciaGuardada { acordes: string; bpm: number; compasso: CompassoDaBanda; /** Compassos em cada acorde. */ cada: '1' | '2' }

export const MAXIMO_GUARDADAS = 12;

export function guardarSequencia(lista: SequenciaGuardada[], nova: SequenciaGuardada): SequenciaGuardada[] {
  return [nova, ...lista.filter((s) => s.acordes !== nova.acordes || s.compasso !== nova.compasso)].slice(0, MAXIMO_GUARDADAS);
}

const vale = (s: Partial<SequenciaGuardada> | null) => !!s && typeof s.acordes === 'string' && typeof s.bpm === 'number' && !!s.compasso && s.compasso in TEMPOS && (s.cada === '1' || s.cada === '2');

export function lerGuardadas(texto: string | null): SequenciaGuardada[] {
  try {
    const lido: unknown = JSON.parse(texto ?? '[]');
    return Array.isArray(lido) ? lido.filter(vale) : [];
  } catch {
    return [];
  }
}

export const linkDaSequencia = (base: string, { acordes, bpm, compasso, cada }: SequenciaGuardada) =>
  `${base}/acordes?modo=tocar&${Object.entries({ acordes, bpm, compasso, cada }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
