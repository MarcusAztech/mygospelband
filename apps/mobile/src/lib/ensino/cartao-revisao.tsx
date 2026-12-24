import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useSyncExternalStore } from 'react';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { filaDeNotas } from './fila-de-notas';
import { conviteDaRevisao, semAsJaRevistas } from './revisao-rapida';

export function useRevisaoRapida() {
  const { token } = useSessao();
  const esperando = useSyncExternalStore(filaDeNotas.assinar, filaDeNotas.aulasEsperando, filaDeNotas.aulasEsperando);
  const consulta = useQuery({ queryKey: ['revisao-rapida', token], queryFn: () => api.revisaoRapida(token!), enabled: !!token });
  const { data } = consulta;
  return { ...consulta, data: useMemo(() => data && semAsJaRevistas(data, esperando), [data, esperando]) };
}

/** Na Escola, só quando três aulas ou mais já passaram do dia de rever. */
export function CartaoRevisao() {
  const router = useRouter();
  const { data } = useRevisaoRapida();
  const convite = data && conviteDaRevisao(data);
  if (!convite) return null;
  return (
    <Cartao titulo={tr('Revisão rápida')}>
      <Texto>{convite}</Texto>
      <Botao secundario titulo={tr('Rever tudo de uma vez')} onPress={() => router.push('/revisao-rapida')} />
    </Cartao>
  );
}
