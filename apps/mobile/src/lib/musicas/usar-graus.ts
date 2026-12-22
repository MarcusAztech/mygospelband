import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const CHAVE = 'mgb.cifra-em-graus';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let guardado: boolean | null = null;

function atual(): boolean {
  if (guardado !== null) return guardado;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: fica em acordes */ }
  return (guardado = texto === '1');
}

function mudar(graus: boolean): void {
  guardado = graus;
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, graus ? '1' : '0');
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, graus ? '1' : '0');
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };

/** Cifra em graus (I, IV, V) em vez de acordes, lembrado neste aparelho. */
export function useGraus(): [boolean, (graus: boolean) => void] {
  return [useSyncExternalStore(ouvir, atual, () => false), mudar];
}
