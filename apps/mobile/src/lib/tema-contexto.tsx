import { useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { api } from './api';
import { useSessao } from './sessao';
import { aplicarTema, DESTAQUES, type Modo, paleta } from './tema';

/*
 * Preferência de tema de cada pessoa: claro, escuro ou automático (segue o aparelho),
 * e a cor de destaque (uma das seis ou a da igreja). Fica guardada no aparelho.
 */

export type ModoEscolhido = Modo | 'auto';
export type Destaque = (typeof DESTAQUES)[number]['id'] | 'igreja';
interface Preferencia { modo: ModoEscolhido; destaque: Destaque }

const CHAVE = 'mgb.tema';
const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';

function lerPreferencia(): Preferencia {
  try {
    const p = naWeb ? JSON.parse(window.localStorage.getItem(CHAVE) ?? 'null') : null;
    if (p && typeof p === 'object') return { modo: p.modo ?? 'auto', destaque: p.destaque ?? 'igreja' };
  } catch { /* preferência corrompida: volta ao padrão */ }
  return { modo: 'auto', destaque: 'igreja' };
}

const escuroNoAparelho = () => naWeb && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

interface ValorTema {
  modo: ModoEscolhido;
  destaque: Destaque;
  /** Modo de fato aplicado (o automático já resolvido). */
  modoAtual: Modo;
  /** Cor da igreja (vinda do /eu), se a igreja tiver uma. */
  corIgreja: string | null;
  definir: (p: Partial<Preferencia>) => void;
}

const Contexto = createContext<ValorTema | null>(null);

export function ProvedorTema({ children }: { children: ReactNode }) {
  const { token } = useSessao();
  const [pref, setPref] = useState<Preferencia>(lerPreferencia);
  const [sistemaEscuro, setSistemaEscuro] = useState<boolean>(() => !!escuroNoAparelho());
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const corIgreja = eu.data?.igrejas.find((i) => i.cor)?.cor ?? null;

  useEffect(() => {
    if (!naWeb || !window.matchMedia) return;
    const consulta = window.matchMedia('(prefers-color-scheme: dark)');
    const mudou = () => setSistemaEscuro(consulta.matches);
    consulta.addEventListener('change', mudou);
    return () => consulta.removeEventListener('change', mudou);
  }, []);

  const modoAtual: Modo = pref.modo === 'auto' ? (sistemaEscuro ? 'escuro' : 'claro') : pref.modo;
  const cor = pref.destaque === 'igreja'
    ? corIgreja ?? DESTAQUES[0].cor
    : DESTAQUES.find((d) => d.id === pref.destaque)?.cor ?? DESTAQUES[0].cor;

  // Aplica no mesmo instante da renderização: as variáveis CSS mudam antes da pintura.
  useMemo(() => aplicarTema(paleta(modoAtual, cor)), [modoAtual, cor]);

  const definir = useCallback((p: Partial<Preferencia>) => {
    setPref((atual) => {
      const nova = { ...atual, ...p };
      if (naWeb) window.localStorage.setItem(CHAVE, JSON.stringify(nova));
      return nova;
    });
  }, []);

  const valor = useMemo(() => ({ ...pref, modoAtual, corIgreja, definir }), [pref, modoAtual, corIgreja, definir]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useTema(): ValorTema {
  const v = useContext(Contexto);
  if (!v) throw new Error('useTema fora do ProvedorTema');
  return v;
}
