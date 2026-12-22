import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useSessao } from './sessao';

/** Igreja da tela: a do endereço ou a primeira da conta, com o papel da pessoa nela. */
export function useIgreja(pedida?: string | null) {
  const { token, carregando } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const igrejas = eu.data?.igrejas ?? [];
  const igreja = igrejas.find((i) => i.id === pedida) ?? igrejas[0] ?? null;
  return {
    token, igrejas, igreja, igrejaId: igreja?.id ?? null, usuarioId: eu.data?.usuario.id ?? null,
    lider: igreja?.papel === 'lider' || igreja?.papel === 'admin',
    carregando: carregando || (!!token && eu.isPending),
  };
}
