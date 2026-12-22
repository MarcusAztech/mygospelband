import * as SecureStore from 'expo-secure-store';
import { useCallback, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { chaveDoCapo, lembrarCapo, lerCapos, type Capos } from './capo';

/* A casa fica no aparelho do músico: o que ele escolhe no ensaio já aparece no culto. */
const CHAVE = 'mgb.capo';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let guardados: Capos | null = null;

function atuais(): Capos {
  if (guardados) return guardados;
  let texto: string | null = null;
  try {
    texto = naWeb ? window.localStorage.getItem(CHAVE) : Platform.OS === 'web' ? null : SecureStore.getItem(CHAVE);
  } catch { /* cofre indisponível: começa sem nada guardado */ }
  return (guardados = lerCapos(texto));
}

function trocar(novos: Capos): void {
  guardados = novos;
  try {
    if (naWeb) window.localStorage.setItem(CHAVE, JSON.stringify(novos));
    else if (Platform.OS !== 'web') SecureStore.setItem(CHAVE, JSON.stringify(novos));
  } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };

/** Casa do capotraste desta versão neste tom, lembrada entre o ensaio e o culto. */
export function useCapo(versaoId: string | undefined, tom: string | null): [number, (casa: number) => void] {
  const chave = chaveDoCapo(versaoId, tom);
  const casa = useSyncExternalStore(ouvir, () => (chave && atuais()[chave]) || 0, () => 0);
  const mudar = useCallback((nova: number) => { if (chave) trocar(lembrarCapo(atuais(), chave, nova)); }, [chave]);
  return [casa, mudar];
}

/** Ao sair da conta: a próxima pessoa no aparelho começa sem as escolhas da anterior. */
export function esquecerCapos(): void { trocar({}); }
