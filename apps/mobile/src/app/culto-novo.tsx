import { BotaoVoltar } from '@/lib/voltar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { paraIso, proximoDomingo } from '@/lib/datas';
import { useSessao } from '@/lib/sessao';

/** Líder marca um culto ou ensaio. Depois vai direto montar a escala. */
export default function CultoNovo() {
  const { igrejaId } = useLocalSearchParams<{ igrejaId: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token } = useSessao();
  const [data, setData] = useState(proximoDomingo());
  const [hora, setHora] = useState('19:00');
  const [local, setLocal] = useState('');
  const iso = paraIso(data, hora);

  const criar = useMutation({
    mutationFn: () => api.criarCulto(token!, igrejaId, iso!, local.trim() || undefined),
    onSuccess: async (culto) => {
      await cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
      router.replace({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } });
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Novo culto', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <Cartao titulo="Quando é?">
        <Texto suave>Data (dia/mês/ano)</Texto>
        <Campo value={data} onChangeText={setData} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" />
        <Texto suave>Horário</Texto>
        <Campo value={hora} onChangeText={setHora} placeholder="19:00" keyboardType="numbers-and-punctuation" />
        <Texto suave>Local (opcional)</Texto>
        <Campo value={local} onChangeText={setLocal} placeholder="Templo principal" />
        {!iso && <Texto>Confira a data e o horário.</Texto>}
        {criar.isError && <Texto>{criar.error.message}</Texto>}
        <Botao titulo="Criar e montar a escala" onPress={() => criar.mutate()} carregando={criar.isPending} desabilitado={!iso} />
      </Cartao>
    </Tela>
  );
}
