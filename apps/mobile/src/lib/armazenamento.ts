import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Guarda o token: no celular, no cofre do sistema; na web, no localStorage do navegador. */
export const armazenamento = {
  async ler(chave: string): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(chave) ?? null;
    return SecureStore.getItemAsync(chave);
  },
  async gravar(chave: string, valor: string): Promise<void> {
    if (Platform.OS === 'web') return globalThis.localStorage?.setItem(chave, valor);
    await SecureStore.setItemAsync(chave, valor);
  },
  async apagar(chave: string): Promise<void> {
    if (Platform.OS === 'web') return globalThis.localStorage?.removeItem(chave);
    await SecureStore.deleteItemAsync(chave);
  },
};
