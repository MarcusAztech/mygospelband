import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Share } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { Aviso } from '../musicas/campos-musica';
import { useSessao } from '../sessao';
import { hojeEmBrasilia } from './mes-de-pratica';
import { resumoParaProfessor } from './resumo-para-professor';

/** Em Minha prática: um resumo do estudo para a pessoa mandar a quem ensina música a ela. Ela lê antes; o app não manda nada sozinho. */
export function CartaoProfessor() {
  const { token } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [semWhatsapp, setSemWhatsapp] = useState(false);
  const mes = hojeEmBrasilia().slice(0, 7);
  const ligada = !!token && aberto;
  const doMes = useQuery({ queryKey: ['mes-de-pratica', token, mes], queryFn: () => api.mesDePratica(token!, mes), enabled: ligada });
  const pontos = useQuery({ queryKey: ['pontos-da-pratica', token], queryFn: () => api.pontosDaPratica(token!), enabled: ligada });
  const progresso = useQuery({ queryKey: ['progresso'], queryFn: () => api.progresso(token!), enabled: ligada });
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas, enabled: ligada });
  if (!token) return null;
  const consultas = [doMes, pontos, progresso, trilhas];
  const falhou = consultas.find((q) => q.isError);
  const pronto = doMes.data && pontos.data && progresso.data && trilhas.data;
  const texto = pronto && resumoParaProfessor({ mes: doMes.data, pontos: pontos.data.itens, trilhas: trilhas.data.itens, aulas: progresso.data.aulas });
  const mandar = async () => {
    if (!texto) return;
    if (Platform.OS === 'web') await Linking.openURL(linkWhatsappGrupo(texto)).then(() => setSemWhatsapp(false), () => setSemWhatsapp(true));
    else await Share.share({ message: texto }).catch(() => undefined);
  };
  return (
    <Cartao titulo={tr('Para o seu professor')}>
      <Texto>{tr('Tem aula com alguém? Mande um resumo do que você estudou e do que está difícil.')}</Texto>
      {!aberto && <Botao secundario titulo={tr('Montar o resumo')} onPress={() => setAberto(true)} />}
      {aberto && !pronto && !falhou && <ActivityIndicator />}
      {aberto && !pronto && falhou && (
        <>
          <Aviso>{tr('Não consegui montar o resumo. {0}', falhou.error!.message)}</Aviso>
          <Botao secundario titulo={tr('Tentar de novo')} onPress={() => { for (const q of consultas) if (q.isError) void q.refetch(); }} />
        </>
      )}
      {aberto && pronto && !texto && <Texto suave>{tr('Ainda não há prática para contar. Faça uma aula e volte aqui.')}</Texto>}
      {aberto && !!texto && (
        <>
          <Texto>{texto}</Texto>
          <Botao titulo={Platform.OS === 'web' ? tr('Mandar pelo WhatsApp') : tr('Mandar')} onPress={() => void mandar()} />
          {semWhatsapp && <Aviso>{tr('Não consegui abrir o WhatsApp.')}</Aviso>}
          <Texto suave>{tr('Só vai para quem você escolher. A igreja não recebe este resumo.')}</Texto>
        </>
      )}
    </Cartao>
  );
}
