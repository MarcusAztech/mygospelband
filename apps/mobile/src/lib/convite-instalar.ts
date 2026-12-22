import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { caminhoDeInstalar, type Caminho } from './instalar';

/** O evento do Chrome que abre a janela de instalação. Não existe no iPhone. */
interface Convite extends Event { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const ouvintes = new Set<() => void>();
let convite: Convite | null = null;
let instalouAgora = false;
const avisar = () => ouvintes.forEach((f) => f());

// O navegador avisa uma vez só, logo ao abrir: por isso este arquivo é carregado com o app, e não com a tela que tem o botão.
if (naWeb) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e as Convite; avisar(); });
  window.addEventListener('appinstalled', () => { convite = null; instalouAgora = true; avisar(); });
}

/** Aberto pelo ícone da tela inicial, e não numa aba do navegador. */
export const abertoComoApp = () => naWeb
  && (!!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

const atual = (): Caminho => (naWeb ? caminhoDeInstalar(navigator.userAgent, instalouAgora || abertoComoApp(), !!convite) : null);
const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useCaminhoDeInstalar = () => useSyncExternalStore(ouvir, atual, () => null);

export async function instalar(): Promise<void> {
  const c = convite;
  if (!c) return;
  await c.prompt();
  await c.userChoice;
  // Cada convite vale uma vez: se a pessoa disse não, fica o caminho pelo menu.
  convite = null;
  avisar();
}
