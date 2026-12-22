import type { Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { AcharMusica } from '@/lib/musicas/achar-musica';
import { Acao, Aviso, CampoOrigem, CamposVersao, contouDaVersao, DetalhesMusica, musicaVazia, paraMusicaNova, paraVersao, Rotulo, versaoVazia } from '@/lib/musicas/campos-musica';
import { duracaoTexto } from '@/lib/musicas/dados';
import { porLink } from '@/lib/musicas/links-iguais';
import { chaveDoNome, parecidasCom } from '@/lib/musicas/nomes-parecidos';
import { comVersaoNova, levarAoRepertorio } from '@/lib/musicas/recem-cadastrada';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Cadastro completo: acha a música nos serviços, cola o link e o app adianta título, artista e versão. */
export default function MusicaNova() {
  const params = useLocalSearchParams<{ igrejaId?: string; titulo?: string; repertorio?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const [musica, setMusica] = useState({ ...musicaVazia, titulo: params.titulo ?? '' });
  const [versao, setVersao] = useState(versaoVazia);
  const [detalhes, setDetalhes] = useState(false);
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const parecidas = useMemo(() => parecidasCom(musica.titulo, existentes.data?.itens ?? []), [musica.titulo, existentes.data]);
  const mesmoNome = parecidas.length > 0 && chaveDoNome(parecidas[0]!.titulo) === chaveDoNome(musica.titulo);
  const achar = useMemo(() => porLink(existentes.data?.itens ?? []), [existentes.data]);
  const doLink = versao.links.map(achar).find((a) => a !== null)?.musica;
  // Quem veio da montagem do repertório leva a que já existe, sem cadastrar de novo.
  const usar = (m: Musica) => { levarAoRepertorio(igrejaId!, m); router.back(); };
  const jaExiste = (m: Musica) => (params.repertorio && router.canGoBack()
    ? <Acao key={m.id} titulo={`Usar ${m.titulo} no repertório`} aoTocar={() => usar(m)} />
    : <Acao key={m.id} titulo={`Abrir ${m.titulo}`} aoTocar={() => router.replace({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } })} />);
  const corpo = paraMusicaNova(musica, versao);

  const salvar = useMutation({
    mutationFn: () => api.criarMusica(token!, igrejaId!, corpo!),
    onSuccess: async (m) => {
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      // Veio da montagem do repertório: volta para lá com a música já na lista.
      if (params.repertorio && router.canGoBack()) {
        levarAoRepertorio(igrejaId!, m);
        return router.back();
      }
      router.replace({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } });
    },
  });

  // É outra gravação de uma que já existe: o que foi preenchido vira versão dela, sem redigitar.
  const dadosVersao = contouDaVersao(versao) ? paraVersao(versao) : null;
  const guardarEm = dadosVersao ? parecidas.filter((m) => m.id !== doLink?.id) : [];
  const guardar = useMutation({
    mutationFn: async (m: Musica) => comVersaoNova(m, await api.salvarVersao(token!, igrejaId!, m.id, dadosVersao!)),
    onSuccess: async (m) => {
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      if (params.repertorio && router.canGoBack()) usar(m);
      else router.replace({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } });
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Nova música', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre numa igreja pelo Perfil para cadastrar músicas.</Texto></Cartao>}
      {igrejaId && token && (
        <>
          <AcharMusica token={token} inicial={params.titulo ?? ''} aoEscolher={(e) => {
            // Escolher um resultado é dizer "é esta": troca o que veio da busca e guarda o resto.
            setMusica((m) => ({ ...m, titulo: e.titulo, origem: e.interprete ? `Gravação de outro artista: ${e.interprete}` : m.origem }));
            setVersao((v) => ({ ...v, interprete: e.interprete ?? '', nome: e.versao ?? '', duracao: e.duracaoSegundos ? duracaoTexto(e.duracaoSegundos) : '' }));
          }} />
          <Cartao titulo="Que música é?">
            <Rotulo>Título</Rotulo>
            <Campo value={musica.titulo} onChangeText={(titulo) => setMusica((m) => ({ ...m, titulo }))} placeholder="Nome da música" />
            {parecidas.length > 0 && (
              <>
                <Aviso>{`${mesmoNome ? 'Já existe uma música com esse nome.' : 'Já existe uma música com nome parecido.'} Se for a mesma em outra gravação, preencha a versão aqui embaixo e guarde como versão dela.`}</Aviso>
                {parecidas.map(jaExiste)}
              </>
            )}
          </Cartao>
          <Cartao titulo="Que versão a igreja toca?">
            <CamposVersao resumido valor={versao} aoMudar={setVersao} token={token} termo={`${musica.titulo} ${versao.interprete}`}
              aoLerLink={(d) => {
                // Só preenche o que está vazio: o que a pessoa escreveu vale mais.
                setMusica((m) => ({ ...m, titulo: m.titulo || d.titulo || '', origem: m.origem || (d.interprete ? `Gravação de outro artista: ${d.interprete}` : '') }));
                setVersao((v) => ({ ...v, interprete: v.interprete || d.interprete || '', nome: v.nome || d.versao || '' }));
              }} />
            {doLink && (
              <>
                <Aviso>{`Esse link já está na música “${doLink.titulo}” da igreja.`}</Aviso>
                {jaExiste(doLink)}
              </>
            )}
          </Cartao>
          <Cartao titulo="Sobre a música">
            <CampoOrigem valor={musica} aoMudar={setMusica} />
            {detalhes ? <DetalhesMusica valor={musica} aoMudar={setMusica} />
              : <Acao titulo="Compositores, tom original e momento" aoTocar={() => setDetalhes(true)} />}
          </Cartao>
          {guardarEm.map((m) => (
            <Botao key={m.id} secundario titulo={`Guardar como outra versão de ${m.titulo}`} onPress={() => guardar.mutate(m)}
              carregando={guardar.isPending && guardar.variables.id === m.id} desabilitado={guardar.isPending || salvar.isPending} />
          ))}
          {guardar.isError && <Aviso>{guardar.error.message}</Aviso>}
          {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
          {!corpo && <Texto suave>Para salvar, preencha o título e de onde a música veio.</Texto>}
          <Botao titulo={params.repertorio ? 'Salvar e pôr no repertório' : 'Salvar música'} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!corpo || guardar.isPending} />
        </>
      )}
    </Tela>
  );
}
