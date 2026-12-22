import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/* A batida que a pessoa escolheu para cada música, por instrumento. Fica neste aparelho. */
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const chave = (musicaId: string, instrumento: string) => `mgb.batida.${musicaId}.${instrumento}`;
const lidas = new Map<string, string | null>();
const ouvintes = new Set<() => void>();

function ler(k: string): string | null {
  const antes = lidas.get(k);
  if (antes !== undefined) return antes;
  let id: string | null = null;
  try {
    id = naWeb ? window.localStorage.getItem(k) : Platform.OS === 'web' ? null : SecureStore.getItem(k);
  } catch { /* sem acesso ao que foi guardado: vale a batida comum */ }
  lidas.set(k, id);
  return id;
}

/** Nulo volta para a batida comum do compasso. */
export function escolherBatida(musicaId: string, instrumento: string, id: string | null): void {
  const k = chave(musicaId, instrumento);
  lidas.set(k, id);
  try {
    if (naWeb) { if (id) window.localStorage.setItem(k, id); else window.localStorage.removeItem(k); }
    else if (Platform.OS !== 'web') SecureStore.setItem(k, id ?? '');
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

/** A escolha de agora, para quem precisa de várias músicas de uma vez. */
export const batidaGuardada = (musicaId: string, instrumento: string): string | null => ler(chave(musicaId, instrumento)) || null;

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
export const useBatidaDaMusica = (musicaId: string | undefined, instrumento: string | null | undefined): string | null =>
  useSyncExternalStore(ouvir, () => (musicaId && instrumento ? ler(chave(musicaId, instrumento)) || null : null), () => null);
