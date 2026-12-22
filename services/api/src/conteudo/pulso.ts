import { type AndamentoDoPulso, Compasso, type NivelOuvido, pulsosDoCompasso, type TreinoDePulso } from '@mgb/contratos';

/** Compassos com clique, sem clique e quantas vezes isso se repete. */
const NIVEIS: Record<NivelOuvido, { com: number; sem: number; vezes: number }> = {
  1: { com: 2, sem: 1, vezes: 4 },
  2: { com: 2, sem: 2, vezes: 3 },
  3: { com: 1, sem: 3, vezes: 3 },
};
/** Fora disto, bater um toque por pulso vira espera ou correria. */
const BPM_MINIMO = 50, BPM_MAXIMO = 160;
const MAXIMO = 4;
const COMUNS = [60, 80, 110];

export interface MusicaComBpm { titulo: string; bpm: number | null; compasso: string | null }

/** Os andamentos das músicas, sem repetir o mesmo BPM e compasso; sem nenhum, um lento, um médio e um rápido. */
export function treinoDePulso(nivel: NivelOuvido, musicas: MusicaComBpm[]): TreinoDePulso {
  const { com, sem, vezes } = NIVEIS[nivel];
  const montar = (titulo: string | null, bpm: number, compasso: AndamentoDoPulso['compasso']): AndamentoDoPulso => {
    const pulsos = pulsosDoCompasso(compasso);
    // Compasso de dois pulsos passa depressa: dobra, para o silêncio durar.
    const dobro = pulsos === 2 ? 2 : 1;
    return { titulo, bpm, compasso, pulsos, comClique: com * dobro, semClique: sem * dobro };
  };
  const delas = new Map<string, AndamentoDoPulso>();
  for (const { titulo, bpm, compasso } of musicas) {
    const c = Compasso.safeParse(compasso ?? '4/4').data;
    // O 7/8 não tem um pulso igual para bater.
    if (!bpm || bpm < BPM_MINIMO || bpm > BPM_MAXIMO || !c || c === '7/8') continue;
    const chave = `${bpm} ${c}`;
    if (delas.size < MAXIMO && !delas.has(chave)) delas.set(chave, montar(titulo, bpm, c));
  }
  return { nivel, vezes, andamentos: delas.size ? [...delas.values()] : COMUNS.map((bpm) => montar(null, bpm, '4/4')) };
}
