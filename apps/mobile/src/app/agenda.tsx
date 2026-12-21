import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** webcal:// faz o celular abrir o calendário dele; o Google Agenda assina pelo parâmetro cid. */
const webcal = (url: string) => url.replace(/^https?:\/\//, 'webcal://');
const google = (url: string) => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal(url))}`;

/** Minhas escalas num link .ics que o Google Agenda, o calendário do iPhone e o Outlook atualizam sozinhos. */
export default function TelaAgenda() {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const agenda = useQuery({ queryKey: ['agenda', token], queryFn: () => api.agenda(token!), enabled: !!token });
  const [copiado, setCopiado] = useState(false);
  const definir = (dados: { url: string | null }) => { cliente.setQueryData(['agenda', token], dados); setCopiado(false); };
  const ligar = useMutation({ mutationFn: () => api.novoLinkAgenda(token!), onSuccess: definir });
  const desligar = useMutation({ mutationFn: () => api.desligarAgenda(token!), onSuccess: definir });
  const url = agenda.data?.url ?? null;

  async function copiar() {
    if (!url) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    }
  }

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Escalas no calendário', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <TicoDiz>Coloca as escalas no calendário do celular. Mudou a escala, o calendário muda junto. Esquecer ensaio agora só se for de propósito.</TicoDiz>
      {!url ? (
        <Cartao titulo="Ligar a agenda">
          <Texto>Gera um link só seu com todas as suas escalas, de todas as igrejas. O calendário confere o link sozinho de tempos em tempos.</Texto>
          <Botao titulo="Gerar o meu link" onPress={() => ligar.mutate()} carregando={ligar.isPending || agenda.isPending} />
          {ligar.isError && <Texto>{ligar.error.message}</Texto>}
        </Cartao>
      ) : (
        <>
          <Cartao titulo="Adicionar ao calendário">
            <Botao titulo="Google Agenda" onPress={() => void Linking.openURL(google(url))} />
            <Botao secundario titulo="iPhone ou Outlook" onPress={() => void Linking.openURL(webcal(url))} />
            <Texto suave>No Google Agenda, confirme "Adicionar". Ele atualiza a cada poucas horas; o iPhone, a cada hora.</Texto>
          </Cartao>
          <Cartao titulo="Seu link">
            <Text selectable style={estilos.link}>{url}</Text>
            {Platform.OS === 'web' && <Botao secundario titulo={copiado ? 'Copiado!' : 'Copiar o link'} onPress={() => void copiar()} />}
            <Texto suave>Quem tiver esse link vê as suas escalas. Se ele vazar, troque: o antigo para de funcionar.</Texto>
            <Botao secundario titulo="Trocar o link" onPress={() => ligar.mutate()} carregando={ligar.isPending} />
            <Botao secundario titulo="Desligar a agenda" onPress={() => desligar.mutate()} carregando={desligar.isPending} />
          </Cartao>
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  link: { fontFamily: fontes.texto, fontSize: 13, color: cores.texto, backgroundColor: cores.neutroSuave, padding: espaco.p, borderRadius: raio.campo },
});
