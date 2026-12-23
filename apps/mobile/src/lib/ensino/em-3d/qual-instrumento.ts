import { useLocalSearchParams } from 'expo-router';
import type { Instrumento3D } from './medidas';

/** O exercício só diz a afinação; violão e guitarra têm a mesma. A aula ou o treino aberto diz qual dos dois é. */
export function useInstrumentoDaTela(afinacao: number[]): Instrumento3D {
  const { id, instrumento } = useLocalSearchParams<{ id?: string; instrumento?: string }>();
  if (afinacao.length === 4) return 'baixo';
  return instrumento === 'guitarra' || id?.startsWith('guitarra-') ? 'guitarra' : 'violao';
}
