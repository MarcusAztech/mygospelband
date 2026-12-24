import { tr } from '@/lib/idioma';
/**
 * As faixas separadas ficam só neste navegador, por pessoa e versão da música. Nunca vão para o servidor: gravação
 * comprada não pode ser repassada (ADR 0005).
 */
export interface FaixaGuardada { id: string; dono: string; nome: string; volume: number; muda: boolean; arquivo: Blob }

const ABERTO = { atual: null as Promise<IDBDatabase> | null };

export const guardaDisponivel = () => typeof indexedDB !== 'undefined';
export const donoDe = (usuarioId: string, versaoId: string) => `${usuarioId}|${versaoId}`;

function abrir(): Promise<IDBDatabase> {
  ABERTO.atual ??= new Promise<IDBDatabase>((ok, erro) => {
    const p = indexedDB.open('mgb-faixas', 1);
    p.onupgradeneeded = () => {
      p.result.createObjectStore('faixas', { keyPath: 'id' }).createIndex('dono', 'dono');
      p.result.createObjectStore('comecos');
    };
    p.onsuccess = () => {
      // Outra aba com versão mais nova do app precisa do banco livre.
      p.result.onversionchange = () => { p.result.close(); ABERTO.atual = null; };
      ok(p.result);
    };
    p.onerror = () => { ABERTO.atual = null; erro(p.error ?? new Error(tr('Não consegui abrir o armazenamento.'))); };
  });
  return ABERTO.atual;
}

async function usar<T>(loja: 'faixas' | 'comecos', modo: IDBTransactionMode, f: (l: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const banco = await abrir();
  return new Promise((ok, erro) => {
    const tx = banco.transaction(loja, modo);
    const p = f(tx.objectStore(loja));
    tx.oncomplete = () => ok(p.result);
    const falhou = () => erro(tx.error?.name === 'QuotaExceededError'
      ? new Error(tr('Não há espaço neste aparelho para guardar a faixa.')) : tx.error ?? new Error(tr('Não consegui guardar a faixa.')));
    tx.onerror = falhou;
    tx.onabort = falhou;
  });
}

/** Na ordem em que foram colocadas (o id começa pela hora). */
export const listarFaixas = async (dono: string): Promise<FaixaGuardada[]> =>
  ((await usar('faixas', 'readonly', (l) => l.index('dono').getAll(dono))) as FaixaGuardada[]).sort((a, b) => a.id.localeCompare(b.id));

export async function guardarFaixa(f: FaixaGuardada): Promise<void> {
  // Pede para o navegador não apagar sozinho quando faltar espaço. Ele pode negar.
  void navigator.storage?.persist?.().catch(() => false);
  await usar('faixas', 'readwrite', (l) => l.put(f));
}
export const apagarFaixa = async (id: string): Promise<void> => { await usar('faixas', 'readwrite', (l) => l.delete(id)); };

export const lerComeco = async (dono: string): Promise<number> => ((await usar('comecos', 'readonly', (l) => l.get(dono))) as number | undefined) ?? 0;
export const guardarComeco = async (dono: string, ms: number): Promise<void> => { await usar('comecos', 'readwrite', (l) => l.put(ms, dono)); };
