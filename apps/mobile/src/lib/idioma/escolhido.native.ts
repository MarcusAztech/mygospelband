import * as SecureStore from 'expo-secure-store';

export function lerEscolhido(): string | null {
  try { return SecureStore.getItem('mgb.idioma'); } catch { return null; }
}

export function gravarEscolhido(idioma: string): void {
  try { SecureStore.setItem('mgb.idioma', idioma); } catch { /* sem onde guardar: vale só nesta sessão */ }
}
