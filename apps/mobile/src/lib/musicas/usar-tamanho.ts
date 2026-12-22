import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** Quanto a cifra cresce em Acompanhar, do tamanho normal ao que se lê de longe no pedestal. */
export const TAMANHOS = [1, 1.25, 1.5, 1.8];

const CHAVE = 'mgb.tamanho-cifra';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let guardado: number | null = null;

function atual(): number {
  if (guardado !== null) return guardado;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: fica o tamanho normal */ }
  const n = Number(texto);
  return (guardado = TAMANHOS[n] ? n : 0);
}

function mudar(passo: 1 | -1): void {
  guardado = Math.max(0, Math.min(TAMANHOS.length - 1, atual() + passo));
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, String(guardado));
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, String(guardado));
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };

/** Tamanho da cifra, lembrado neste aparelho de um culto para o outro. */
export function useTamanho(): [number, (passo: 1 | -1) => void] {
  return [TAMANHOS[useSyncExternalStore(ouvir, atual, () => 0)]!, mudar];
}
