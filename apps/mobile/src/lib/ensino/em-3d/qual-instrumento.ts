import { useLocalSearchParams } from 'expo-router';
import type { QuemBate } from '../aula-no-instrumento';
import type { Instrumento3D } from './medidas';

/** O exercício só diz a afinação; violão e guitarra têm a mesma. A aula ou o treino aberto diz qual dos dois é. */
export function useInstrumentoDaTela(afinacao: number[]): Instrumento3D {
  const { id, instrumento } = useLocalSearchParams<{ id?: string; instrumento?: string }>();
  if (afinacao.length === 4) return 'baixo';
  return instrumento === 'guitarra' || id?.startsWith('guitarra-') ? 'guitarra' : 'violao';
}

/** De quem é a batida da aula aberta. */
export function useQuemBate(): QuemBate | undefined {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id?.startsWith('violao-') ? 'violao' : id?.startsWith('guitarra-') ? 'guitarra' : id?.startsWith('baixo-') ? 'baixo' : undefined;
}
