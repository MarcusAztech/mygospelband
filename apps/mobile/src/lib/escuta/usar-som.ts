import { INSTRUMENTOS, type Instrumento } from '@mgb/escuta';
import { useEffect, useState } from 'react';
import { somar } from './mistura';
import type { Faixas } from './ouvinte';

/** A música, um instrumento sozinho ou a música sem ele. */
export type Som = 'tudo' | `so-${Instrumento}` | `sem-${Instrumento}`;

/** O que tocar. Enquanto a mistura não fica pronta, `preparando`. */
export function useSom(gravacao: Blob, faixas: Faixas | null, som: Som): { blob: Blob; preparando: boolean; falhou: boolean } {
  const [mistura, setMistura] = useState<{ som: Som; de: Faixas; blob: Blob | null } | null>(null);
  const fora = som.startsWith('sem-') ? (som.slice(4) as Instrumento) : null;
  useEffect(() => {
    if (!fora || !faixas) return;
    let vale = true;
    Promise.all(INSTRUMENTOS.filter((k) => k !== fora).map((k) => faixas[k].arrayBuffer()))
      .then((f) => vale && setMistura({ som, de: faixas, blob: new Blob([somar(f)], { type: 'audio/wav' }) }))
      .catch(() => vale && setMistura({ som, de: faixas, blob: null }));
    return () => { vale = false; };
  }, [som, fora, faixas]);
  if (!faixas || som === 'tudo') return { blob: gravacao, preparando: false, falhou: false };
  if (!fora) return { blob: faixas[som.slice(3) as Instrumento], preparando: false, falhou: false };
  const pronta = mistura?.som === som && mistura.de === faixas ? mistura : null;
  return { blob: pronta?.blob ?? gravacao, preparando: !pronta, falhou: pronta?.blob === null };
}
