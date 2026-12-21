import { useQuery } from '@tanstack/react-query';
import { reloadAppAsync } from 'expo';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';
import { api } from './api';
import {
  corResolvida, type Destaque, escuroNoAparelho, gravarPreferencia, lerPreferencia, type ModoEscolhido, modoResolvido,
  type Preferencia,
} from './preferencia-tema';
import { useSessao } from './sessao';
import { aplicarTema, type Modo, paleta, TEMA_INICIAL } from './tema';

export type { Destaque, ModoEscolhido } from './preferencia-tema';

/*
 * Preferência de tema de cada pessoa: claro, escuro ou automático (segue o aparelho),
 * e a cor de destaque (uma das seis ou a da igreja). Fica guardada no aparelho.
 */

const naWeb = Platform.OS === 'web' && typeof window !== 'undefined';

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
  const [sistemaEscuro, setSistemaEscuro] = useState<boolean>(escuroNoAparelho);
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const corIgreja = eu.data?.igrejas.find((i) => i.cor)?.cor ?? null;

  useEffect(() => {
    if (!naWeb) {
      const s = Appearance.addChangeListener(({ colorScheme }) => setSistemaEscuro(colorScheme === 'dark'));
      return () => s.remove();
    }
    if (!window.matchMedia) return;
    const consulta = window.matchMedia('(prefers-color-scheme: dark)');
    const mudou = () => setSistemaEscuro(consulta.matches);
    consulta.addEventListener('change', mudou);
    return () => consulta.removeEventListener('change', mudou);
  }, []);

  const modoAtual: Modo = modoResolvido(pref, sistemaEscuro);
  // Antes do /eu chegar, usa a última cor da igreja guardada.
  const cor = corResolvida(pref, eu.data ? corIgreja : pref.corIgreja);

  // Aplica no mesmo instante da renderização: as variáveis CSS mudam antes da pintura.
  useMemo(() => aplicarTema(paleta(modoAtual, cor)), [modoAtual, cor]);

  // Guarda a cor da igreja para a próxima abertura.
  useEffect(() => {
    if (!eu.data || corIgreja === (pref.corIgreja ?? null)) return;
    setPref((atual) => { const nova = { ...atual, corIgreja }; gravarPreferencia(nova); return nova; });
  }, [eu.data, corIgreja, pref.corIgreja]);

  // No celular os estilos foram criados com as cores da abertura: se o tema mudou, recarrega.
  useEffect(() => {
    if (naWeb || Platform.OS === 'web') return;
    if (modoAtual === TEMA_INICIAL.modo && cor === TEMA_INICIAL.cor) return;
    const t = setTimeout(() => { void reloadAppAsync('tema').catch(() => {}); }, 250);
    return () => clearTimeout(t);
  }, [modoAtual, cor]);

  const definir = useCallback((p: Partial<Preferencia>) => {
    setPref((atual) => {
      const nova = { ...atual, ...p };
      gravarPreferencia(nova);
      return nova;
    });
  }, []);

  const valor = useMemo(() => ({ modo: pref.modo, destaque: pref.destaque, modoAtual, corIgreja, definir }),
    [pref.modo, pref.destaque, modoAtual, corIgreja, definir]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useTema(): ValorTema {
  const v = useContext(Contexto);
  if (!v) throw new Error('useTema fora do ProvedorTema');
  return v;
}
