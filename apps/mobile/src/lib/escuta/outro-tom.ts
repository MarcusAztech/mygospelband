import { transporAcorde } from '@mgb/contratos';
import type { Analise, Nota } from '@mgb/escuta';
import { moverTom } from '../musicas/ajustar-lista';

/** A gravação em outro tom, sem conta pesada: o arquivo diz que é mais rápido (e soa mais agudo), e o navegador segura a velocidade sem mexer na altura. */

/** Mais que isso a voz fica irreconhecível. */
export const MAIS_SEMITONS = 6;

/** O cabeçalho de um WAV nosso com a velocidade trocada. Quem toca divide a velocidade por `razao`; um segundo do arquivo novo são `razao` segundos da música. */
export function cabecaNoTom(cabeca: ArrayBuffer, semitons: number): { cabeca: ArrayBuffer; razao: number } {
  const saida = cabeca.slice(0);
  const v = new DataView(saida);
  const antes = v.getUint32(24, true);
  const hertz = Math.round(antes * 2 ** (semitons / 12));
  v.setUint32(24, hertz, true);
  v.setUint32(28, hertz * v.getUint16(32, true), true);
  return { cabeca: saida, razao: hertz / antes };
}

/** O que o app ouviu, no tom em que a gravação está soando. */
export function noTom(a: Analise, semitons: number): Analise {
  if (!semitons) return a;
  const tom = a.tom && moverTom(a.tom, semitons);
  const acorde = (nome: string) => transporAcorde(nome, semitons, tom);
  const notas = (l: Nota[]) => l.map((n) => ({ ...n, nota: n.nota + semitons }));
  return {
    ...a,
    tom,
    acordes: a.acordes.map((x) => (x.nome ? { ...x, nome: acorde(x.nome), raiz: (x.raiz + semitons + 12) % 12 } : x)),
    compassos: a.compassos.map((c) => ({ ...c, acordes: c.acordes.map((x) => ({ ...x, nome: acorde(x.nome) })) })),
    solos: a.solos && a.solos.map((s) => ({ ...s, notas: notas(s.notas) })),
    baixo: a.baixo && notas(a.baixo),
    voz: a.voz && notas(a.voz),
  };
}
