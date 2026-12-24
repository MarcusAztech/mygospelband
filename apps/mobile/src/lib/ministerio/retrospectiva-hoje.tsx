import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao } from '../componentes';
import { TicoDiz } from '../tico';

/** Em dezembro e janeiro, chama para a retrospectiva do ano (o de agora em dezembro, o que passou em janeiro). */
export function anoDaRetrospectiva(agora = new Date()): number | null {
  const b = new Date(agora.getTime() - 3 * 3600_000);
  if (b.getUTCMonth() === 11) return b.getUTCFullYear();
  if (b.getUTCMonth() === 0) return b.getUTCFullYear() - 1;
  return null;
}

export function RetrospectivaNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const ano = anoDaRetrospectiva();
  const q = useQuery({ queryKey: ['retrospectiva', igrejaId, String(ano)], queryFn: () => api.retrospectiva(token, igrejaId, ano!), enabled: !!ano });
  if (!ano || !q.data?.eu.encontros) return null;
  return (
    <Cartao titulo={tr('Seu {0} no ministério', ano)}>
      <TicoDiz humor="animado">{tr('{0} {1} servindo. Vem ver o resto!', q.data.eu.encontros, q.data.eu.encontros === 1 ? tr('encontro') : tr('encontros'))}</TicoDiz>
      <Botao secundario titulo={tr('Ver minha retrospectiva')} onPress={() => router.push({ pathname: '/retrospectiva', params: { igrejaId } })} />
    </Cartao>
  );
}
