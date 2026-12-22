import { TEMAS, type Tema } from '@mgb/contratos';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { Platform } from 'react-native';
import { lerMomentos, MAXIMO_MOMENTOS } from './sugerir-momentos';

const chave = (igrejaId: string) => `mgb.momentos.${igrejaId}`;
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';

function ler(igrejaId: string): Tema[] {
  try {
    return lerMomentos(naWeb ? window.localStorage.getItem(chave(igrejaId)) : Platform.OS === 'web' ? null : SecureStore.getItem(chave(igrejaId)), TEMAS);
  } catch { return []; }
}

/** A ordem dos momentos do culto, lembrada neste aparelho de um culto para o outro. */
export function useMomentos(igrejaId: string): [Tema[], (m: Tema[]) => void] {
  const [guardado, setGuardado] = useState(() => ({ igrejaId, momentos: ler(igrejaId) }));
  let atual = guardado;
  // A igreja pode chegar depois de a tela abrir.
  if (guardado.igrejaId !== igrejaId) setGuardado(atual = { igrejaId, momentos: ler(igrejaId) });
  return [atual.momentos, (m) => {
    const novos = m.slice(0, MAXIMO_MOMENTOS);
    setGuardado({ igrejaId, momentos: novos });
    try {
      if (naWeb) window.localStorage.setItem(chave(igrejaId), novos.join(','));
      else if (Platform.OS !== 'web') SecureStore.setItem(chave(igrejaId), novos.join(','));
    } catch { /* sem onde guardar: vale só agora */ }
  }];
}
