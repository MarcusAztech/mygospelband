import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text } from 'react-native';
import { doMinisterio, google, mensagemDaAgenda, mensagemDaAgendaMinisterio, webcal } from '@/lib/agenda-links';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Agenda da igreja inteira (todos os cultos, ensaios e eventos, com quem toca) num link .ics para o grupo. */
export default function TelaAgendaIgreja() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igreja, igrejaId, lider } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const chave = ['agenda-igreja', igrejaId];
  const agenda = useQuery({ queryKey: chave, queryFn: () => api.agendaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const [copiado, setCopiado] = useState(false);
  const definir = (dados: { url: string | null }) => { cliente.setQueryData(chave, dados); setCopiado(false); };
  const ligar = useMutation({ mutationFn: () => api.novoLinkAgendaIgreja(token!, igrejaId!), onSuccess: definir });
  const desligar = useMutation({ mutationFn: () => api.desligarAgendaIgreja(token!, igrejaId!), onSuccess: definir });
  const url = agenda.data?.url ?? null;
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId && !!url });
  const nomes = (ministerios.data?.itens ?? []).map((m) => m.nome);
  const [so, setSo] = useState<string | null>(null);
  const escolhido = so && nomes.includes(so) ? so : nomes[0] ?? null;
  const urlMinisterio = url && escolhido ? doMinisterio(url, escolhido) : null;

  async function copiar() {
    if (!url) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    }
  }

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Agenda da igreja'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <TicoDiz>
        {lider
          ? tr('Liga aqui e manda no grupo: todo mundo vê os cultos e ensaios no calendário do celular, com quem toca e as músicas. Ninguém mais pergunta "quando é o ensaio?". Bom, perguntar vão, mas aí é preguiça.')
          : tr('Todos os cultos e ensaios da igreja no calendário do seu celular, com quem toca e as músicas.')}
      </TicoDiz>
      {!url ? (
        <Cartao titulo={tr('Agenda da igreja inteira')}>
          {lider ? (
            <>
              <Texto>{tr('Gera um link com todos os encontros da igreja, de todos os ministérios. Qualquer pessoa da igreja pega o link aqui no app.')}</Texto>
              <Botao titulo={tr('Ligar a agenda da igreja')} onPress={() => ligar.mutate()} carregando={ligar.isPending || agenda.isPending} />
              {ligar.isError && <Texto>{ligar.error.message}</Texto>}
            </>
          ) : (
            <Texto>{agenda.isPending ? tr('Carregando…') : tr('A liderança ainda não ligou a agenda da igreja. Enquanto isso, suas escalas vão para o calendário em Perfil → Minhas escalas no calendário.')}</Texto>
          )}
        </Cartao>
      ) : (
        <>
          <Cartao titulo={tr('Adicionar ao calendário')}>
            <Botao titulo={tr('Google Agenda')} onPress={() => void Linking.openURL(google(url))} />
            <Botao secundario titulo={tr('iPhone ou Outlook')} onPress={() => void Linking.openURL(webcal(url))} />
            <Botao secundario titulo={tr('Mandar no grupo do WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(mensagemDaAgenda(igreja?.nome ?? 'igreja', url)))} />
            <Texto suave>{tr('Mostra de 30 dias atrás até um ano à frente. O Google Agenda atualiza a cada poucas horas; o iPhone, a cada hora.')}</Texto>
          </Cartao>
          {nomes.length > 1 && urlMinisterio && escolhido && (
            <Cartao titulo={tr('Só de um ministério')}>
              <Texto suave>{tr('Para o grupo de um ministério: o calendário mostra só os encontros dele.')}</Texto>
              <Pilulas opcoes={nomes.map((n) => ({ valor: n, rotulo: n }))} valor={escolhido} aoEscolher={setSo} />
              <Botao titulo={tr('Google Agenda')} onPress={() => void Linking.openURL(google(urlMinisterio))} />
              <Botao secundario titulo={tr('iPhone ou Outlook')} onPress={() => void Linking.openURL(webcal(urlMinisterio))} />
              <Botao secundario titulo={tr('Mandar no grupo do {0}', escolhido)} onPress={() => void Linking.openURL(linkWhatsappGrupo(mensagemDaAgendaMinisterio(escolhido, urlMinisterio)))} />
            </Cartao>
          )}
          <Cartao titulo={tr('O link')}>
            <Text selectable style={estilos.link}>{url}</Text>
            {Platform.OS === 'web' && <Botao secundario titulo={copiado ? tr('Copiado!') : tr('Copiar o link')} onPress={() => void copiar()} />}
            <Texto suave>{tr('Quem tiver o link vê os encontros e os nomes de quem toca (nunca telefone nem e-mail).')}</Texto>
            {lider && (
              <>
                <Botao secundario titulo={tr('Trocar o link')} onPress={() => ligar.mutate()} carregando={ligar.isPending} />
                <Botao secundario titulo={tr('Desligar a agenda da igreja')} onPress={() => desligar.mutate()} carregando={desligar.isPending} />
                <Texto suave>{tr('Trocou ou desligou, o link antigo para de funcionar para todo mundo.')}</Texto>
              </>
            )}
          </Cartao>
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  link: { fontFamily: fontes.texto, fontSize: 13, color: cores.texto, backgroundColor: cores.neutroSuave, padding: espaco.p, borderRadius: raio.campo },
});
