import { tr } from '@/lib/idioma';
import type { Analise } from '@mgb/escuta';
import type { Acerto } from './acertos';
import type { NotaMudada } from './notas-corrigidas';
import type { Faixas } from './ouvinte';

/** A última escuta de cada versão, e as das gravações avulsas, com o áudio, para voltar a elas outro dia. Só neste navegador, como as faixas (ADR 0005). */
export interface EscutaGuardada { dono: string; nome: string; gravacao: Blob; analise: Analise; /** O que a pessoa corrigiu por cima da análise. */ acertos?: Acerto[]; notas?: NotaMudada[]; /** A pessoa dividiu ou juntou partes: a conta nova não desfaz. */ partesDaPessoa?: boolean; quando: string }
/** Os instrumentos separados de uma música só, a última: cada uma ocupa perto de 100 MB. */
interface FaixasGuardadas { dono: string; faixas: Faixas }
const ULTIMA = 'ultima';

type Loja = 'escutas' | 'faixas';
function comABase<T>(loja: Loja, modo: IDBTransactionMode, f: (l: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    const p = indexedDB.open('mgb-escuta', 2);
    p.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) p.result.createObjectStore('escutas', { keyPath: 'dono' });
      if (oldVersion < 2) p.result.createObjectStore('faixas');
    };
    p.onerror = () => erro(p.error ?? new Error(tr('Não consegui abrir o armazenamento.')));
    p.onsuccess = () => {
      const tx = p.result.transaction(loja, modo);
      const r = f(tx.objectStore(loja));
      tx.oncomplete = () => { p.result.close(); ok(r.result); };
      const falhou = () => { p.result.close(); erro(tx.error ?? new Error(tr('Não consegui guardar a escuta.'))); };
      tx.onerror = falhou;
      tx.onabort = falhou;
    };
  });
}
export const lerEscuta = async (dono: string) => (await comABase('escutas', 'readonly', (l) => l.get(dono))) as EscutaGuardada | undefined;
/** As avulsas da pessoa, da mais nova para a mais velha. `base` é a chave da primeira; as outras têm a hora no fim. */
export const listarEscutas = async (base: string): Promise<EscutaGuardada[]> =>
  ((await comABase('escutas', 'readonly', (l) => l.getAll(IDBKeyRange.bound(base, `${base}:\uffff`)))) as EscutaGuardada[]).sort((a, b) => b.quando.localeCompare(a.quando));
export const guardarEscuta = async (e: EscutaGuardada): Promise<void> => { await comABase('escutas', 'readwrite', (l) => l.put(e)); };

/** Nulo quando a última música separada foi outra. */
export async function lerFaixasDaEscuta(dono: string): Promise<Faixas | null> {
  const g = (await comABase('faixas', 'readonly', (l) => l.get(ULTIMA))) as FaixasGuardadas | undefined;
  return g?.dono === dono ? g.faixas : null;
}
export const guardarFaixasDaEscuta = async (dono: string, faixas: Faixas): Promise<void> => {
  await comABase('faixas', 'readwrite', (l) => l.put({ dono, faixas } satisfies FaixasGuardadas, ULTIMA));
};
/** As faixas de outra gravação não podem sobrar para esta. */
export async function esquecerFaixasDaEscuta(dono: string): Promise<void> {
  if (await lerFaixasDaEscuta(dono)) await comABase('faixas', 'readwrite', (l) => l.delete(ULTIMA));
}
export const esquecerEscuta = async (dono: string): Promise<void> => {
  await comABase('escutas', 'readwrite', (l) => l.delete(dono));
  await esquecerFaixasDaEscuta(dono);
};
