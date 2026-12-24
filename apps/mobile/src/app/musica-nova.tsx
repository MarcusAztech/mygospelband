import { tr } from '@/lib/idioma';
import type { DadosDoLink, Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { AcharMusica } from '@/lib/musicas/achar-musica';
import { Acao, Aviso, CampoOrigem, CamposVersao, contouDaVersao, DetalhesMusica, musicaVazia, paraMusicaNova, paraVersao, Rotulo, versaoVazia, type RascunhoMusica, type RascunhoVersao } from '@/lib/musicas/campos-musica';
import { linkCompartilhado, type Compartilhado } from '@/lib/musicas/compartilhado';
import { duracaoTexto } from '@/lib/musicas/dados';
import { guardarNaAba, lerDaAba, tirarDaAba } from '@/lib/musicas/guardar-na-aba';
import { porLink } from '@/lib/musicas/links-iguais';
import { chaveDoNome, parecidasCom } from '@/lib/musicas/nomes-parecidos';
import { comVersaoNova, levarAoRepertorio } from '@/lib/musicas/recem-cadastrada';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

interface Aberta { titulo: string; musica: RascunhoMusica; versao: RascunhoVersao }

/** Cadastro completo: acha a música nos serviços, cola o link e o app adianta título, artista e versão. */
export default function MusicaNova() {
  const params = useLocalSearchParams<{ igrejaId?: string; titulo?: string; repertorio?: string } & Compartilhado>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  // Veio do botão Compartilhar do YouTube, do Spotify ou do Cifra Club: o link já entra na versão.
  const veio = linkCompartilhado(params);
  const versaoInicial = { ...versaoVazia, links: veio ? [veio] : [] };
  const vazia = { ...musicaVazia, titulo: params.titulo ?? '' };
  // Quem foi conferir a música em outro site e voltou continua de onde parou. Chegar com outro nome é outra música.
  const chave = `musica-nova.${params.igrejaId ?? ''}`;
  const [retomada, setRetomada] = useState(() => {
    const aberta = lerDaAba<Aberta>(chave);
    return aberta && (!params.titulo || params.titulo === aberta.titulo) ? aberta : null;
  });
  const [musica, setMusica] = useState<RascunhoMusica>(retomada?.musica ?? vazia);
  const [versao, setVersao] = useState<RascunhoVersao>(() => {
    if (!retomada) return versaoInicial;
    const { links } = retomada.versao;
    // Quem estava no meio do cadastro e foi buscar o link não perde o que escreveu.
    return veio && !links.includes(veio) && links.length < 8 ? { ...retomada.versao, links: [...links, veio] } : retomada.versao;
  });
  const escreveu = JSON.stringify(musica) !== JSON.stringify(vazia) || contouDaVersao(versao);
  useEffect(() => {
    if (escreveu) guardarNaAba(chave, { titulo: params.titulo ?? '', musica, versao } satisfies Aberta);
    else tirarDaAba(chave);
  }, [escreveu, chave, params.titulo, musica, versao]);
  const [detalhes, setDetalhes] = useState(!!retomada && !!(retomada.musica.autores || retomada.musica.tom || retomada.musica.temas.length));
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const parecidas = useMemo(() => parecidasCom(musica.titulo, existentes.data?.itens ?? []), [musica.titulo, existentes.data]);
  const mesmoNome = parecidas.length > 0 && chaveDoNome(parecidas[0]!.titulo) === chaveDoNome(musica.titulo);
  const achar = useMemo(() => porLink(existentes.data?.itens ?? []), [existentes.data]);
  const doLink = versao.links.map(achar).find((a) => a !== null)?.musica;
  // Quem veio da montagem do repertório leva a que já existe, sem cadastrar de novo.
  const usar = (m: Musica) => { tirarDaAba(chave); levarAoRepertorio(igrejaId!, m); router.back(); };
  const jaExiste = (m: Musica) => (params.repertorio && router.canGoBack()
    ? <Acao key={m.id} titulo={tr('Usar {0} no repertório', m.titulo)} aoTocar={() => usar(m)} />
    : <Acao key={m.id} titulo={tr('Abrir {0}', m.titulo)} aoTocar={() => { tirarDaAba(chave); router.replace({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } }); }} />);
  const corpo = paraMusicaNova(musica, versao);

  const usarDados = (d: DadosDoLink) => {
    // Só preenche o que está vazio: o que a pessoa escreveu vale mais.
    setMusica((m) => ({ ...m, titulo: m.titulo || d.titulo || '', origem: m.origem || (d.interprete ? `Gravação de outro artista: ${d.interprete}` : '') }));
    setVersao((v) => ({ ...v, interprete: v.interprete || d.interprete || '', nome: v.nome || d.versao || '' }));
  };
  const lido = useQuery({ queryKey: ['link-compartilhado', veio], queryFn: () => api.lerLink(token!, veio!), enabled: !!token && !!veio, staleTime: Infinity, retry: false });
  const [usado, setUsado] = useState<DadosDoLink | null>(null);
  if (lido.data && usado !== lido.data) { setUsado(lido.data); usarDados(lido.data); }

  const salvar = useMutation({
    mutationFn: () => api.criarMusica(token!, igrejaId!, corpo!),
    onSuccess: async (m) => {
      tirarDaAba(chave);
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
      tirarDaAba(chave);
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      if (params.repertorio && router.canGoBack()) usar(m);
      else router.replace({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } });
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Nova música'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre numa igreja pelo Perfil para cadastrar músicas.')}</Texto></Cartao>}
      {igrejaId && token && (
        <>
          {veio && versao.links.includes(veio) && !doLink && (
            <Cartao>
              <Texto>{lido.isFetching ? tr('Recebi o link. Lendo o nome da música…') : tr('Recebi o link. Confira o título e a versão e salve.')}</Texto>
            </Cartao>
          )}
          {retomada && escreveu && (
            <Cartao>
              <Texto>{tr('Continuei de onde você parou.')}</Texto>
              <Acao titulo={tr('Começar do zero')} aoTocar={() => { setMusica(vazia); setVersao(versaoInicial); setRetomada(null); if (lido.data) usarDados(lido.data); }} />
            </Cartao>
          )}
          <AcharMusica token={token} inicial={params.titulo ?? ''} aoUsarNome={(titulo) => setMusica((m) => ({ ...m, titulo }))} aoEscolher={(e) => {
            // Escolher um resultado é dizer "é esta": troca o que veio da busca e guarda o resto.
            setMusica((m) => ({ ...m, titulo: e.titulo, origem: e.interprete ? `Gravação de outro artista: ${e.interprete}` : m.origem }));
            setVersao((v) => ({ ...v, interprete: e.interprete ?? '', nome: e.versao ?? '', duracao: e.duracaoSegundos ? duracaoTexto(e.duracaoSegundos) : '' }));
          }} />
          <Cartao titulo={tr('Que música é?')}>
            <Rotulo>{tr('Título')}</Rotulo>
            <Campo value={musica.titulo} onChangeText={(titulo) => setMusica((m) => ({ ...m, titulo }))} placeholder={tr('Nome da música')} />
            {parecidas.length > 0 && (
              <>
                <Aviso>{tr('{0} Se for a mesma em outra gravação, preencha a versão aqui embaixo e guarde como versão dela.', mesmoNome ? tr('Já existe uma música com esse nome.') : tr('Já existe uma música com nome parecido.'))}</Aviso>
                {parecidas.map(jaExiste)}
              </>
            )}
          </Cartao>
          <Cartao titulo={tr('Que versão a igreja toca?')}>
            <CamposVersao resumido valor={versao} aoMudar={setVersao} token={token} termo={`${musica.titulo} ${versao.interprete}`}
              aoLerLink={usarDados} />
            {doLink && (
              <>
                <Aviso>{tr('Esse link já está na música “{0}” da igreja.', doLink.titulo)}</Aviso>
                {jaExiste(doLink)}
              </>
            )}
          </Cartao>
          <Cartao titulo={tr('Sobre a música')}>
            <CampoOrigem valor={musica} aoMudar={setMusica} />
            {detalhes ? <DetalhesMusica valor={musica} aoMudar={setMusica} />
              : <Acao titulo={tr('Compositores, tom original e momento')} aoTocar={() => setDetalhes(true)} />}
          </Cartao>
          {guardarEm.map((m) => (
            <Botao key={m.id} secundario titulo={tr('Guardar como outra versão de {0}', m.titulo)} onPress={() => guardar.mutate(m)}
              carregando={guardar.isPending && guardar.variables.id === m.id} desabilitado={guardar.isPending || salvar.isPending} />
          ))}
          {guardar.isError && <Aviso>{guardar.error.message}</Aviso>}
          {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
          {!corpo && <Texto suave>{tr('Para salvar, preencha o título e de onde a música veio.')}</Texto>}
          <Botao titulo={params.repertorio ? tr('Salvar e pôr no repertório') : tr('Salvar música')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!corpo || guardar.isPending} />
        </>
      )}
    </Tela>
  );
}
