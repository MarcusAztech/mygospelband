import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { armazenamento } from './armazenamento';
import { esquecerRascunhos } from './musicas/guardar-na-aba';
import { esquecerCapos } from './musicas/usar-capo';
import { esquecerVistos } from './musicas/usar-vistos';
import { apagarCopias } from './sem-internet';

const CHAVE = 'mgb.token';

interface ValorSessao {
  carregando: boolean;
  token: string | null;
  guardar: (token: string) => Promise<void>;
  sair: () => Promise<void>;
}

const Contexto = createContext<ValorSessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    armazenamento.ler(CHAVE).then(setToken).finally(() => setCarregando(false));
  }, []);

  const guardar = useCallback(async (novo: string) => {
    await apagarCopias();
    await armazenamento.gravar(CHAVE, novo);
    setToken(novo);
  }, []);

  const sair = useCallback(async () => {
    if (token) await api.sair(token).catch(() => undefined);
    await armazenamento.apagar(CHAVE);
    await apagarCopias();
    esquecerCapos();
    esquecerRascunhos();
    esquecerVistos();
    setToken(null);
  }, [token]);

  const valor = useMemo(() => ({ carregando, token, guardar, sair }), [carregando, token, guardar, sair]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de ProvedorSessao');
  return valor;
}
