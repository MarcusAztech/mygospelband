import { AppState } from 'react-native';
import { AudioContext as ContextoDoCelular, AudioManager } from 'react-native-audio-api';

/** Toca mesmo com a chave de silêncio do iPhone ligada: quem abre um metrônomo quer ouvir. */
export const SO_SOM = { ios: { category: 'playback' as const, mode: 'default' as const, options: ['mixWithOthers' as const] } };

/** A biblioteca segue a Web Audio do navegador, então o resto do app usa as mesmas chamadas nos dois. */
export function criarContexto(): AudioContext | null {
  try {
    AudioManager.setSystemOptions(SO_SOM);
    const ctx = new ContextoDoCelular();
    // Fora da tela o som para e deixa de gastar bateria; o próximo som o liga de novo.
    AppState.addEventListener('change', (estado) => {
      if (estado === 'background' && ctx.state === 'running') void ctx.suspend().catch(() => {});
    });
    return ctx as unknown as AudioContext;
  } catch {
    return null;
  }
}
