import separate from '@audio/neural-separate';
import { HERTZ_DA_GRAVACAO } from './conversa.js';
import { INSTRUMENTOS, type Instrumento } from './partes.js';
import { emMono } from './wav.js';

const FAIXA_DO_MODELO: Record<Instrumento, string> = { voz: 'vocals', bateria: 'drums', baixo: 'bass', outros: 'other' };

type Opcoes = Pick<NonNullable<Parameters<typeof separate>[1]>, 'weights' | 'wasmPaths' | 'progress' | 'session'>;

/** Um ou dois canais em 44.100 Hz viram quatro faixas em mono. `outros` junta guitarra, violão, teclado e o que sobrar. */
export async function separar(canais: Float32Array[], opcoes: Opcoes): Promise<Record<Instrumento, Float32Array>> {
  const { stems } = await separate(canais, {
    ...opcoes, sampleRate: HERTZ_DA_GRAVACAO, model: 'scnet',
    // Metade do tempo do padrão, por uma diferença que quase não se ouve (0,07 a 0,17 dB, medida por quem fez o pacote).
    step: 0.5,
  });
  return Object.fromEntries(INSTRUMENTOS.map((k) => [k, emMono(stems[FAIXA_DO_MODELO[k]]!)])) as Record<Instrumento, Float32Array>;
}
