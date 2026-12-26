import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { armazenamento } from './armazenamento';
import { filaDeNotas } from './ensino/fila-de-notas';
import { aulaNoMeio, treinoNoMeio } from './ensino/guardar-parada';
import { esquecerRascunhos } from './musicas/guardar-na-aba';
import { esquecerCapos } from './musicas/usar-capo';
import { esquecerVistos } from './musicas/usar-vistos';
import { apagarCopias } from './sem-internet';

const CHAVE = 'mgb.token';
/** Marca que este login já passou pelo primeiro acesso, para não perguntar de novo. */
const CHAVE_ENTRADA = 'mgb.entrada';

interface ValorSessao {
  carregando: boolean;
  token: string | null;
  guardar: (token: string) => Promise<void>;
  entradaFeita: boolean;
  concluirEntrada: () => Promise<void>;
  /** `venceu`: a sessão acabou sozinha. As notas por enviar ficam, porque a mesma pessoa deve entrar de novo. */
  sair: (venceu?: boolean) => Promise<void>;
}

const Contexto = createContext<ValorSessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [entradaFeita, setEntradaFeita] = useState(false);

  useEffect(() => {
    Promise.all([armazenamento.ler(CHAVE), armazenamento.ler(CHAVE_ENTRADA)])
      .then(([guardado, entrada]) => { setToken(guardado); setEntradaFeita(entrada === 'feita'); })
      .finally(() => setCarregando(false));
  }, []);

  const guardar = useCallback(async (novo: string) => {
    await apagarCopias();
    await armazenamento.apagar(CHAVE_ENTRADA);
    await armazenamento.gravar(CHAVE, novo);
    setEntradaFeita(false);
    setToken(novo);
  }, []);

  const sair = useCallback(async (venceu = false) => {
    if (token) await api.sair(token).catch(() => undefined);
    await armazenamento.apagar(CHAVE);
    await armazenamento.apagar(CHAVE_ENTRADA);
    await apagarCopias();
    if (!venceu) await filaDeNotas.esquecer();
    await Promise.all([aulaNoMeio.apagar(), treinoNoMeio.apagar()]);
    esquecerCapos();
    esquecerRascunhos();
    esquecerVistos();
    setToken(null);
  }, [token]);

  const concluirEntrada = useCallback(async () => {
    setEntradaFeita(true);
    await armazenamento.gravar(CHAVE_ENTRADA, 'feita');
  }, []);

  const valor = useMemo(() => ({ carregando, token, guardar, sair, entradaFeita, concluirEntrada }),
    [carregando, token, guardar, sair, entradaFeita, concluirEntrada]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de ProvedorSessao');
  return valor;
}
