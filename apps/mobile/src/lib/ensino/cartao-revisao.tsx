import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { conviteDaRevisao } from './revisao-rapida';

export function useRevisaoRapida() {
  const { token } = useSessao();
  return useQuery({ queryKey: ['revisao-rapida', token], queryFn: () => api.revisaoRapida(token!), enabled: !!token });
}

/** Na Escola, só quando três aulas ou mais já passaram do dia de rever. */
export function CartaoRevisao() {
  const router = useRouter();
  const { data } = useRevisaoRapida();
  const convite = data && conviteDaRevisao(data);
  if (!convite) return null;
  return (
    <Cartao titulo="Revisão rápida">
      <Texto>{convite}</Texto>
      <Botao secundario titulo="Rever tudo de uma vez" onPress={() => router.push('/revisao-rapida')} />
    </Cartao>
  );
}
