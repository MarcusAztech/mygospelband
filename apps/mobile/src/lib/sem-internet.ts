import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Cópia, no navegador, do que a banda precisa durante o culto: conta, cultos, músicas, letras e lista de partituras.
 * É sempre a rede primeiro. A cópia só aparece quando a internet falha ou demora demais, e some ao sair da conta.
 */
const CACHE = 'mgb-dados';
const DIAS_14 = 14 * 24 * 60 * 60 * 1000;

const temCache = () => Platform.OS === 'web' && typeof caches !== 'undefined';
const chave = (caminho: string) => `/__copia${caminho}`;
/** Sobe a cada saída de conta: resposta que estava a caminho não é guardada para a pessoa seguinte. */
let geracao = 0;
export const geracaoAtual = () => geracao;

export async function guardarCopia(caminho: string, dados: unknown, daGeracao: number) {
  if (!temCache() || daGeracao !== geracao) return;
  try {
    const c = await caches.open(CACHE);
    await c.put(chave(caminho), new Response(JSON.stringify({ em: Date.now(), dados })));
    if (daGeracao !== geracao) await caches.delete(CACHE);
  } catch { /* Sem espaço ou navegação privada: o app segue sem cópia. */ }
}

export async function lerCopia(caminho: string): Promise<{ em: number; dados: unknown } | null> {
  if (!temCache()) return null;
  try {
    const r = await (await caches.open(CACHE)).match(chave(caminho));
    const copia = r && ((await r.json()) as { em: number; dados: unknown });
    return copia && Date.now() - copia.em < DIAS_14 ? copia : null;
  } catch { return null; }
}

export async function apagarCopia(caminho: string) {
  if (temCache()) await caches.open(CACHE).then((c) => c.delete(chave(caminho))).catch(() => undefined);
}

export async function apagarCopias() {
  geracao += 1;
  avisarRede(null);
  if (temCache()) await caches.delete(CACHE).catch(() => undefined);
}

/** Letra de culto que já passou não fica no aparelho. */
export async function limparCultos(ficam: string[]) {
  if (!temCache()) return;
  const c = await caches.open(CACHE);
  for (const pedido of await c.keys()) {
    const culto = /\/cultos\/([0-9a-f-]{36})\//.exec(pedido.url)?.[1];
    if (culto && !ficam.includes(culto)) await c.delete(pedido);
  }
}

/** Cópia vencida já não é usada: sai do aparelho também. */
export async function limparVencidas() {
  if (!temCache()) return;
  const c = await caches.open(CACHE);
  for (const pedido of await c.keys()) {
    const copia = await c.match(pedido).then((r) => r?.json() as Promise<{ em: number }> | undefined).catch(() => undefined);
    if (!copia || Date.now() - copia.em >= DIAS_14) await c.delete(pedido);
  }
}

// ---------- Aviso na tela ----------

let copiaDe: number | null = null;
const ouvintes = new Set<() => void>();

/** `em` = hora da cópia que está na tela; nulo = a rede respondeu. */
export function avisarRede(em: number | null) {
  if (em === copiaDe) return;
  copiaDe = em;
  ouvintes.forEach((f) => f());
}

export const useCopiaNaTela = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => copiaDe, () => null);

/** Liga o arquivo que faz o app abrir sem internet. Só no app publicado, que sai da mesma origem da API. */
export function ligarAppSemInternet() {
  if (Platform.OS !== 'web' || !('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production' || process.env.EXPO_PUBLIC_API_URL !== '') return;
  void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(async () => {
    const pronto = await navigator.serviceWorker.ready;
    pronto.active?.postMessage({ tipo: 'guardar', enderecos: performance.getEntriesByType('resource').map((r) => r.name) });
  }).catch(() => undefined);
}
