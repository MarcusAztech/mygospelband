import { tr } from '@/lib/idioma';
import { useCallback, useEffect, useState } from 'react';
import { degrauDaVolta } from './contas';
import type { Tocador } from './usar-tocador';

/** Repetir um pedaço da gravação começando devagar e subindo sozinho. */
export function useEstudo({ ir, repetir, volta, voltas, setVelocidade }: Tocador) {
  const [subindo, setSubindo] = useState(false);
  const degrau = subindo && volta ? degrauDaVolta(voltas) : null;
  const noDegrau = degrau?.velocidade;
  useEffect(() => { if (noDegrau) setVelocidade(noDegrau); }, [noDegrau, setVelocidade]);
  // Quem sai do estudo, por onde for, volta a ouvir na velocidade da gravação.
  useEffect(() => { if (subindo && !volta) { setSubindo(false); setVelocidade(1); } }, [subindo, volta, setVelocidade]);
  const estudar = useCallback((de: number, ate: number) => { ir(de); repetir({ de, ate }); setSubindo(true); }, [ir, repetir]);
  /** Continua repetindo, na velocidade que a pessoa escolher. */
  const largar = useCallback(() => setSubindo(false), []);
  return { degrau, estudar, largar };
}

const porCento = (v: number) => `${Math.round(v * 100)}%`;
export const dizerDegrau = ({ velocidade, faltam, proxima }: ReturnType<typeof degrauDaVolta>) => (proxima
  ? tr('A {0}. {1} sobe para {2}.', porCento(velocidade), faltam === 1 ? tr('Na próxima volta') : tr('Em {0} voltas', faltam), porCento(proxima))
  : tr('Já está na velocidade da gravação.'));
