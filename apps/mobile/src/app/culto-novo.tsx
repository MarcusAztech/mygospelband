import { tr } from '@/lib/idioma';
import { BotaoVoltar } from '@/lib/voltar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { paraIso, proximoDomingo } from '@/lib/datas';
import { TIPOS_EVENTO } from '@/lib/evento';
import { Pilulas } from '@/lib/pilulas';
import type { TipoEvento } from '@mgb/contratos';
import { useSessao } from '@/lib/sessao';

/** Líder marca um culto ou ensaio. Depois vai direto montar a escala. */
export default function CultoNovo() {
  const { igrejaId, ministerioId } = useLocalSearchParams<{ igrejaId: string; ministerioId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token } = useSessao();
  const [data, setData] = useState(proximoDomingo());
  const [hora, setHora] = useState('19:00');
  const [local, setLocal] = useState('');
  const [tipo, setTipo] = useState<TipoEvento>('culto');
  const [titulo, setTitulo] = useState('');
  const extra = { tipo, titulo: titulo.trim() || undefined };
  const iso = paraIso(data, hora);
  const ministerios = useQuery({
    queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId), enabled: !!token && !!ministerioId,
  });
  const ministerio = ministerios.data?.itens.find((m) => m.id === ministerioId);
  // No ministério, sugere o local e o horário do primeiro encontro cadastrado.
  useEffect(() => {
    if (!ministerio) return;
    if (ministerio.local) setLocal((l) => l || ministerio.local!);
    if (ministerio.encontros[0]) setHora(ministerio.encontros[0].hora);
  }, [ministerio]);

  const criar = useMutation({
    mutationFn: () => (ministerioId
      ? api.criarCultoNoMinisterio(token!, igrejaId, iso!, ministerioId, local.trim() || undefined, extra)
      : api.criarCulto(token!, igrejaId, iso!, local.trim() || undefined, extra)),
    onSuccess: async (culto) => {
      await Promise.all([
        cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
        cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }),
        cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] }),
      ]);
      router.replace({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } });
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: ministerio ? tr('Nova escala · {0}', ministerio.nome) : tr('Novo culto ou ensaio'),
        headerLeft: () => <BotaoVoltar para={ministerioId ? `/ministerio/${ministerioId}?igrejaId=${igrejaId}` : '/ministerio'} /> }} />
      <Cartao titulo={tr('O que é?')}>
        <Pilulas opcoes={TIPOS_EVENTO} valor={tipo} aoEscolher={setTipo} />
        <Texto suave>{tr('Nome (opcional)')}</Texto>
        <Campo value={titulo} onChangeText={setTitulo} maxLength={80}
          placeholder={tipo === 'ensaio' ? tr('Ensaio geral') : tipo === 'evento' ? tr('Casamento, congresso, vigília…') : tr('Culto da família')} />
      </Cartao>
      <Cartao titulo={tr('Quando é?')}>
        <Texto suave>{tr('Data (dia/mês/ano)')}</Texto>
        <Campo value={data} onChangeText={setData} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" />
        <Texto suave>{tr('Horário')}</Texto>
        <Campo value={hora} onChangeText={setHora} placeholder="19:00" keyboardType="numbers-and-punctuation" />
        <Texto suave>{tr('Local (opcional)')}</Texto>
        <Campo value={local} onChangeText={setLocal} placeholder={tr('Templo principal')} />
        {!iso && <Texto>{tr('Confira a data e o horário.')}</Texto>}
        {criar.isError && <Texto>{criar.error.message}</Texto>}
        <Botao titulo={tr('Criar e montar a escala')} onPress={() => criar.mutate()} carregando={criar.isPending} desabilitado={!iso} />
      </Cartao>
    </Tela>
  );
}
