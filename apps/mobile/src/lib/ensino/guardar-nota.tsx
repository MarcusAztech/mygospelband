import { tr } from '@/lib/idioma';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from '../api';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { CHAVES_DA_PRATICA } from './dia';
import { filaDeNotas } from './fila-de-notas';
import { fraseDaFila } from './por-enviar';

const TENTAR_DE_NOVO_MS = 60_000;

const useQuantas = () => useSyncExternalStore(filaDeNotas.assinar, filaDeNotas.quantas, () => 0);

/** Manda as notas que ficaram no aparelho: ao abrir o app, ao voltar para ele, quando a internet volta e de minuto em minuto. */
export function EnviaNotas() {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const quantas = useQuantas();
  const { data: eu } = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const usuarioId = eu?.usuario.id;
  const espera = quantas > 0;
  useEffect(() => { void filaDeNotas.abrir(); }, []);
  useEffect(() => {
    if (!token || !usuarioId) return;
    const tentar = async () => {
      await filaDeNotas.deQuem(usuarioId);
      if (!filaDeNotas.quantas() || !(await filaDeNotas.enviarTudo(token))) return;
      await Promise.all([['progresso'], ['treinos-feitos'], ['trocas'], ...CHAVES_DA_PRATICA].map((queryKey) => cliente.invalidateQueries({ queryKey })));
    };
    void tentar();
    if (!espera) return;
    const relogio = setInterval(tentar, TENTAR_DE_NOVO_MS);
    const volta = AppState.addEventListener('change', (estado) => { if (estado === 'active') void tentar(); });
    if (Platform.OS === 'web') window.addEventListener('online', tentar);
    return () => { clearInterval(relogio); volta.remove(); if (Platform.OS === 'web') window.removeEventListener('online', tentar); };
  }, [token, usuarioId, espera, cliente]);
  return null;
}

/** Enquanto houver nota esperando, diz isso; senão, mostra o que vier dentro. */
export function NotasEsperando({ children }: { children?: ReactNode }) {
  const quantas = useQuantas();
  if (!quantas) return children;
  return <Cartao titulo={quantas === 1 ? tr('Nota guardada no aparelho') : tr('Notas guardadas no aparelho')}><Texto>{fraseDaFila(quantas)}</Texto></Cartao>;
}
