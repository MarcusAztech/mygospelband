import * as SecureStore from 'expo-secure-store';
import { Appearance, Platform } from 'react-native';
import { DESTAQUES, type Modo } from './cor';

/*
 * Preferência de tema guardada no aparelho e lida de forma síncrona, antes da primeira tela:
 * no navegador pelo localStorage, no celular pelo cofre do sistema (SecureStore.getItem).
 * No celular os estilos são fixos depois de criados; por isso, quando o tema muda,
 * o app recarrega (o que leva um instante) e já abre com as cores novas.
 */

export type ModoEscolhido = Modo | 'auto';
export type Destaque = (typeof DESTAQUES)[number]['id'] | 'igreja';
export interface Preferencia {
  modo: ModoEscolhido;
  destaque: Destaque;
  /** Última cor da igreja conhecida, para o celular abrir já com ela. */
  corIgreja?: string | null;
}

const CHAVE = 'mgb.tema';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const PADRAO: Preferencia = { modo: 'auto', destaque: 'igreja', corIgreja: null };

/** Lê sem esperar. No celular, SecureStore.getItem é síncrono. */
export function lerPreferencia(): Preferencia {
  try {
    const texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
    const p = JSON.parse(texto ?? 'null');
    if (p && typeof p === 'object') return { modo: p.modo ?? 'auto', destaque: p.destaque ?? 'igreja', corIgreja: p.corIgreja ?? null };
  } catch { /* preferência corrompida ou cofre indisponível: volta ao padrão */ }
  return PADRAO;
}

export function gravarPreferencia(p: Preferencia): void {
  const texto = JSON.stringify(p);
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, texto);
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, texto);
  } catch { /* sem onde guardar: vale só nesta sessão */ }
}

/** O aparelho está no modo escuro? */
export function escuroNoAparelho(): boolean {
  if (naWeb) return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return Appearance.getColorScheme() === 'dark';
}

export function modoResolvido(p: Preferencia, escuro: boolean): Modo {
  return p.modo === 'auto' ? (escuro ? 'escuro' : 'claro') : p.modo;
}

export function corResolvida(p: Preferencia, corIgreja: string | null | undefined): string {
  return p.destaque === 'igreja'
    ? corIgreja ?? DESTAQUES[0].cor
    : DESTAQUES.find((d) => d.id === p.destaque)?.cor ?? DESTAQUES[0].cor;
}
