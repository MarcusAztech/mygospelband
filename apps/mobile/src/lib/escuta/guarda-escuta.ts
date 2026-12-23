import type { Analise } from '@mgb/escuta';

/** A última escuta de cada versão, com a gravação, para voltar a ela outro dia. Só neste navegador, como as faixas (ADR 0005). */
export interface EscutaGuardada { dono: string; nome: string; gravacao: Blob; analise: Analise; quando: string }

function comABase<T>(modo: IDBTransactionMode, f: (l: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    const p = indexedDB.open('mgb-escuta', 1);
    p.onupgradeneeded = () => { p.result.createObjectStore('escutas', { keyPath: 'dono' }); };
    p.onerror = () => erro(p.error ?? new Error('Não consegui abrir o armazenamento.'));
    p.onsuccess = () => {
      const tx = p.result.transaction('escutas', modo);
      const r = f(tx.objectStore('escutas'));
      tx.oncomplete = () => { p.result.close(); ok(r.result); };
      const falhou = () => { p.result.close(); erro(tx.error ?? new Error('Não consegui guardar a escuta.')); };
      tx.onerror = falhou;
      tx.onabort = falhou;
    };
  });
}
export const lerEscuta = async (dono: string) => (await comABase('readonly', (l) => l.get(dono))) as EscutaGuardada | undefined;
export const guardarEscuta = async (e: EscutaGuardada): Promise<void> => { await comABase('readwrite', (l) => l.put(e)); };
export const esquecerEscuta = async (dono: string): Promise<void> => { await comABase('readwrite', (l) => l.delete(dono)); };
