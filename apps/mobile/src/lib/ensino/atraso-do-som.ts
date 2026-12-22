import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { lerAtraso } from './atraso';

/* O atraso é do fone e deste aparelho: fica guardado aqui e vale em todos os exercícios de tempo. */
const CHAVE = 'mgb.atraso';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let guardado: number | null = null;

/** Em ms. Some ao início do exercício: é quando a pessoa ouve o primeiro tempo, e não quando o app o mandou tocar. */
export function atrasoDoSom(): number {
  if (guardado !== null) return guardado;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: começa sem ajuste */ }
  return (guardado = lerAtraso(texto));
}

export function guardarAtraso(ms: number): void {
  guardado = ms;
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, String(ms));
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, String(ms));
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
export const useAtrasoDoSom = () => useSyncExternalStore(ouvir, atrasoDoSom, () => 0);
