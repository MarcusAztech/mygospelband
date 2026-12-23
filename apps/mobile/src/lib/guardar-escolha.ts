import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';

/** Uma escolha lembrada neste aparelho e igual em todas as telas abertas. Sem escolha, ou com um valor que não existe mais, vale nulo. */
export function criarEscolha<T extends string>(chave: string, valores: readonly T[]): () => [T | null, (v: T | null) => void] {
  const ouvintes = new Set<() => void>();
  let guardado: T | null | undefined;
  const atual = (): T | null => {
    if (guardado !== undefined) return guardado;
    let texto: string | null = null;
    try {
      texto = naWeb ? window.localStorage.getItem(chave) : Platform.OS === 'web' ? null : SecureStore.getItem(chave);
    } catch { /* cofre indisponível: vale o padrão */ }
    return (guardado = valores.find((v) => v === texto) ?? null);
  };
  const mudar = (v: T | null) => {
    guardado = v;
    try {
      if (naWeb) window.localStorage.setItem(chave, v ?? '');
      else if (Platform.OS !== 'web') SecureStore.setItem(chave, v ?? '');
    } catch { /* sem onde guardar: vale só agora */ }
    ouvintes.forEach((avisar) => avisar());
  };
  const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
  return () => [useSyncExternalStore(ouvir, atual, () => null), mudar];
}
