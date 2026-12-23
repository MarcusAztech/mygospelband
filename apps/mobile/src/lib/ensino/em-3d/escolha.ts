import { useSyncExternalStore } from 'react';

/* Desenho ou 3D: fica guardado neste navegador e vale em todas as telas. O desenho é o de sempre, porque também se lê em voz alta. */
const CHAVE = 'mgb.instrumento3d';
const ouvintes = new Set<() => void>();
let guardado: boolean | null = null;

function em3D(): boolean {
  if (guardado !== null) return guardado;
  try { guardado = window.localStorage.getItem(CHAVE) === 'sim'; } catch { guardado = false; }
  return guardado;
}

export function guardarEm3D(sim: boolean): void {
  guardado = sim;
  try { window.localStorage.setItem(CHAVE, sim ? 'sim' : 'nao'); } catch { /* sem onde guardar: vale só agora */ }
  ouvintes.forEach((avisar) => avisar());
}

const ouvir = (avisar: () => void) => { ouvintes.add(avisar); return () => { ouvintes.delete(avisar); }; };
export const useEm3D = () => useSyncExternalStore(ouvir, em3D, () => false);
