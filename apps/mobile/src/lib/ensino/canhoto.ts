import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/* Quem toca com a esquerda vê o braço ao contrário. Fica guardado neste aparelho e vale em todos os desenhos. */
const CHAVE = 'mgb.canhoto';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let guardado: boolean | null = null;

function canhoto(): boolean {
  if (guardado !== null) return guardado;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: começa como destro */ }
  return (guardado = texto === 'sim');
}

export function guardarCanhoto(sim: boolean): void {
  guardado = sim;
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, sim ? 'sim' : 'nao');
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, sim ? 'sim' : 'nao');
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
export const useCanhoto = () => useSyncExternalStore(ouvir, canhoto, () => false);
