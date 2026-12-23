import type { Exercicio } from '@mgb/contratos';
import { useEffect, useState } from 'react';
import { armazenamento } from '../armazenamento';
import { ondeParou, paraGuardar, type Parada } from './onde-parou';

/** Uma parada por vez em cada lugar: a última. O navegador pode recusar a gravação, e o estudo segue igual. */
const criarLugar = (chave: string) => ({
  ler: () => armazenamento.ler(chave).catch(() => null),
  gravar: (parada: Parada & { de: string }) => armazenamento.gravar(chave, paraGuardar(parada, Date.now())).catch(() => undefined),
  apagar: () => armazenamento.apagar(chave).catch(() => undefined),
});

export const aulaNoMeio = criarLugar('mgb.aula-no-meio');
export const treinoNoMeio = criarLugar('mgb.treino-no-meio');

/** Onde a pessoa saiu da última vez. `de` nulo enquanto não é hora de oferecer. */
export function useParada(lugar: ReturnType<typeof criarLugar>, de: string | null, exercicios: Exercicio[] | undefined): Parada | null {
  const [parada, setParada] = useState<Parada | null>(null);
  useEffect(() => {
    if (de === null || !exercicios) return;
    let aqui = true;
    void lugar.ler().then((g) => { if (aqui) setParada(ondeParou(g, de, exercicios, Date.now())); });
    return () => { aqui = false; setParada(null); };
  }, [lugar, de, exercicios]);
  return parada;
}
