import { detectarFrequencia } from './microfone';
import { reduzir } from './ouvido';

/** Trecho e faixa de busca conforme a corda mais grave: o baixo precisa de uma janela maior. */
export function ajusteDe(afinacao: number[]) {
  const grave = afinacao[0]! < 36;
  return grave ? { tamanho: 8192, fator: 4, minHz: 30, maxHz: 420 } : { tamanho: 4096, fator: 2, minHz: 65, maxHz: 1100 };
}

/** A altura do som mais recente. Aceita um trecho maior que o do ajuste e usa só o fim dele. */
export const alturaDe = (buf: Float32Array, taxa: number, a: ReturnType<typeof ajusteDe>) =>
  detectarFrequencia(reduzir(buf.length > a.tamanho ? buf.subarray(buf.length - a.tamanho) : buf, a.fator), taxa / a.fator, a.minHz, a.maxHz);
