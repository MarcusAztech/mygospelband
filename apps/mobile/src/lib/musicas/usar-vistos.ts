import * as SecureStore from 'expo-secure-store';
import { useCallback, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { lembrarVisto, lerVistos, vistoDoCulto, type Retrato, type Vistos } from './mudancas';

/* O último repertório visto fica no aparelho: ninguém mais sabe se o músico abriu ou não. */
const CHAVE = 'mgb.repertorios-vistos';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
const NADA: Vistos = [];
let guardados: Vistos | null = null;

function atuais(): Vistos {
  if (guardados) return guardados;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: começa sem nada guardado */ }
  return (guardados = lerVistos(texto));
}

function trocar(novos: Vistos): void {
  guardados = novos;
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, JSON.stringify(novos));
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, JSON.stringify(novos));
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };

/** O que a pessoa viu deste culto (nulo = nunca abriu) e como guardar o que ela está vendo agora. */
export function useVisto(cultoId: string): [Retrato[] | null, (musicas: Retrato[]) => void] {
  const antes = vistoDoCulto(useSyncExternalStore(ouvir, atuais, () => NADA), cultoId);
  const guardar = useCallback((musicas: Retrato[]) => trocar(lembrarVisto(atuais(), cultoId, musicas)), [cultoId]);
  return [antes, guardar];
}

/** Ao sair da conta: a próxima pessoa no aparelho começa sem o que a anterior viu. */
export function esquecerVistos(): void { trocar([]); }
