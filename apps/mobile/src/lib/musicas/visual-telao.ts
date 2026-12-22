import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { VisualTelao } from './telao';

/* A aparência fica no aparelho de quem controla. Quem projeta recebe junto com cada tela. */
const CHAVE = 'mgb.telao';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
export const VISUAL_PADRAO: VisualTelao = { fundo: 'preto', maiusculas: false };

export function lerVisual(): VisualTelao {
  try {
    const texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
    const v = JSON.parse(texto ?? 'null');
    if (v && typeof v === 'object') return { fundo: String(v.fundo ?? 'preto'), maiusculas: v.maiusculas === true };
  } catch { /* guardado com defeito ou cofre indisponível: volta ao padrão */ }
  return VISUAL_PADRAO;
}

export function gravarVisual(v: VisualTelao): void {
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, JSON.stringify(v));
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, JSON.stringify(v));
  } catch { /* sem onde guardar: vale só agora */ }
}
