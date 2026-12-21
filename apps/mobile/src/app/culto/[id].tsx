import { BotaoVoltar } from '@/lib/voltar';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { ProntidaoEquipe } from '@/lib/prontidao';
import { Repertorio } from '@/lib/repertorio';
import { EscalaDoCulto } from '@/lib/ministerio/escala';
import { useSessao } from '@/lib/sessao';

/** Tela do líder: monta a escala e o repertório de um culto. */
export default function MontarCulto() {
  const { id, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token } = useSessao();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === id);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Montar culto', headerLeft: () => <BotaoVoltar para={culto?.ministerioId ? `/ministerio/${culto.ministerioId}?igrejaId=${igrejaId}` : '/ministerio'} /> }} />
      {cultos.isPending && <ActivityIndicator />}
      {cultos.data && !culto && <Cartao titulo="Culto"><Texto>Culto não encontrado.</Texto></Cartao>}
      {culto && (
        <>
          <Cartao titulo={dataBonita(culto.data)}>{culto.local && <Texto suave>{culto.local}</Texto>}</Cartao>
          <EscalaDoCulto culto={culto} igrejaId={igrejaId} token={token!} />
          <ProntidaoEquipe cultoId={culto.id} igrejaId={igrejaId} token={token!} />
          <Repertorio culto={culto} igrejaId={igrejaId} token={token!} />
        </>
      )}
    </Tela>
  );
}
