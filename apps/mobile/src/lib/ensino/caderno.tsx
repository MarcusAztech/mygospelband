import { tr } from '@/lib/idioma';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { AnotacaoPessoal } from '../anotacao-pessoal';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';

export function useCaderno() {
  const { token } = useSessao();
  return useQuery({ queryKey: ['caderno', token], queryFn: () => api.caderno(token!), enabled: !!token });
}

export function AnotacaoDaAula({ aulaId, titulo }: { aulaId: string; titulo: string }) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const { data } = useCaderno();
  // Sem o caderno não dá para saber se já existe anotação: escrever agora poderia apagar a antiga.
  if (!token || !data) return null;
  return (
    <AnotacaoPessoal key={aulaId} salva={data.itens.find((i) => i.aulaId === aulaId)?.texto ?? ''} sobre={titulo}
      exemplo={tr('O dedo que esqueço, o trecho que escapa, o que o professor falou…')}
      aoGuardar={async (texto) => { await api.anotarNaAula(token, aulaId, texto); await cliente.invalidateQueries({ queryKey: ['caderno'] }); }} />
  );
}

export function CartaoCaderno() {
  const router = useRouter();
  const quantas = useCaderno().data?.itens.length;
  if (!quantas) return null;
  return (
    <Cartao titulo={tr('Meu caderno')}>
      <Texto>{quantas === 1 ? tr('Você anotou algo em uma aula.') : tr('Você anotou algo em {0} aulas.', quantas)}</Texto>
      <Botao secundario titulo={tr('Abrir o caderno')} onPress={() => router.push('/caderno')} />
    </Cartao>
  );
}
