import { nomeDoAparelho } from '@mgb/contratos';
import { Platform } from 'react-native';
import { api } from './api';
import { chaveParaBytes, precisaTelaDeInicio } from './push-chave';

const GUARDADO = 'mgb.push.id';

export type EstadoPush = 'sem_suporte' | 'tela_de_inicio' | 'bloqueado' | 'desligado' | 'ligado';

/** Como está a notificação neste aparelho (só no app web: no app nativo fica para depois). */
export async function estadoPush(): Promise<EstadoPush> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('serviceWorker' in navigator)) return 'sem_suporte';
  const instalado = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (precisaTelaDeInicio(navigator.userAgent, instalado)) return 'tela_de_inicio';
  if (!('PushManager' in window) || !('Notification' in window)) return 'sem_suporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const inscricao = await reg?.pushManager.getSubscription();
  return inscricao && localStorage.getItem(GUARDADO) ? 'ligado' : 'desligado';
}

/** Pede a permissão, inscreve o navegador e avisa o servidor. */
export async function ligarPush(token: string): Promise<void> {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Sem a sua permissão o aparelho não mostra os avisos. Libere as notificações deste site nas configurações do navegador.');
  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  const reg = await navigator.serviceWorker.ready;
  const { chave } = await api.chavePush(token);
  const atual = await reg.pushManager.getSubscription();
  const inscricao = atual ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chave) as BufferSource });
  const json = inscricao.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { id } = await api.ligarPush(token, { endpoint: json.endpoint, keys: json.keys, aparelho: nomeDoAparelho(navigator.userAgent) });
  localStorage.setItem(GUARDADO, id);
}

/** Desliga só neste aparelho. */
export async function desligarPush(token: string): Promise<void> {
  const id = localStorage.getItem(GUARDADO);
  const reg = await navigator.serviceWorker.getRegistration('/');
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
  localStorage.removeItem(GUARDADO);
  if (id) await api.desligarPush(token, id).catch(() => undefined);
}

/** Id do aparelho atual na lista do servidor. */
export const idDesteAparelho = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(GUARDADO));
