import { MAXIMO_LOTE_MUSICAS } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Aviso, CampoOrigem, musicaVazia } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { completarPelaLista } from '@/lib/musicas/completar-pela-lista';
import { guardarNaAba, lerDaAba, tirarDaAba } from '@/lib/musicas/guardar-na-aba';
import { comHinos, comNomes, lerListaColada, linksSemNome, musicaDaLinha, situacoes } from '@/lib/musicas/lista-colada';
import { NomesDosLinks } from '@/lib/musicas/nomes-dos-links';
import { parecidasCom } from '@/lib/musicas/nomes-parecidos';
import { Pilulas } from '@/lib/pilulas';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Cola a lista que a igreja já tem, confere e cadastra tudo de uma vez. */
export default function MusicasPorLista() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  // Quem foi buscar o resto da lista em outro lugar e voltou encontra o que já tinha colado.
  const chave = `musicas-lista.${params.igrejaId ?? ''}`;
  const [aberta] = useState(() => lerDaAba<{ texto: string; ordem: 'titulo' | 'artista' }>(chave));
  const [texto, setTexto] = useState(aberta?.texto ?? '');
  const [ordem, setOrdem] = useState<'titulo' | 'artista'>(aberta?.ordem ?? 'titulo');
  useEffect(() => {
    if (texto.trim()) guardarNaAba(chave, { texto, ordem });
    else tirarDaAba(chave);
  }, [chave, texto, ordem]);
  // O que a pessoa marcou ou desmarcou na mão, pela posição na lista. Mudou o texto, recomeça.
  const [escolhas, setEscolhas] = useState<Record<number, boolean>>({});
  // As que a igreja já tem e a pessoa não quer completar.
  const [deixar, setDeixar] = useState<Record<number, boolean>>({});
  const [origem, setOrigem] = useState(musicaVazia);
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const linhas = useMemo(() => comHinos(lerListaColada(texto, ordem === 'artista'), existentes.data?.itens ?? []), [texto, ordem, existentes.data]);
  const situacao = useMemo(() => situacoes(linhas, (existentes.data?.itens ?? []).map((m) => m.titulo),
    (existentes.data?.itens ?? []).flatMap((m) => m.versoes.flatMap((v) => v.links.map((l) => l.url)))), [linhas, existentes.data]);
  const parecida = useMemo(() => linhas.map((l, n) => (situacao[n] === 'nova' ? parecidasCom(l.titulo, existentes.data?.itens ?? [])[0]?.titulo : undefined)), [linhas, situacao, existentes.data]);
  const marcada = (n: number) => escolhas[n] ?? situacao[n] === 'nova';
  const vao = linhas.filter((_, n) => marcada(n));
  const completa = useMemo(() => completarPelaLista(linhas, existentes.data?.itens ?? []).map((c, n) => (situacao[n] === 'ja tem' ? c : null)), [linhas, situacao, existentes.data]);
  const vaoCompletar = completa.filter((c, n) => c !== null && !marcada(n) && !deixar[n]);
  const semArtista = vao.filter((l) => !l.interprete && !l.hino).length;
  const faltaOrigem = semArtista > 0 && origem.origem.trim().length < 3;
  const demais = vao.length > MAXIMO_LOTE_MUSICAS;

  const semNome = useMemo(() => linksSemNome(texto), [texto]);
  const salvar = useMutation({
    mutationFn: async () => {
      for (const c of vaoCompletar) await api.salvarVersao(token!, igrejaId!, c!.musica.id, c!.versao.corpo, c!.versao.id);
      if (vao.length > 0) await api.criarMusicasEmLote(token!, igrejaId!, vao.map((l) => musicaDaLinha(l, origem.origem)));
    },
    // Parou no meio: relê as músicas, e as que já foram completadas saem da lista antes de tentar de novo.
    onError: () => cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] }),
    onSuccess: async () => {
      tirarDaAba(chave);
      for (const chave of ['musica', 'cultos', 'repertorios']) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      if (router.canGoBack()) router.back();
      else router.replace('/musicas');
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Colar a lista', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre numa igreja pelo Perfil para cadastrar músicas.</Texto></Cartao>}
      {igrejaId && token && (
        <>
          <Cartao titulo="Cole a lista aqui">
            <Texto suave>Uma música por linha, da planilha, do bloco de notas ou do grupo. Artista, tom e BPM são opcionais. Hino do Cantor Cristão pode vir pelo número, como “CC 15”. Também vale colar só os links do YouTube, do Spotify ou do Cifra Club.</Texto>
            <Campo value={texto} onChangeText={(t) => { setTexto(t); setEscolhas({}); setDeixar({}); }} multiline accessibilityLabel="Lista de músicas"
              placeholder={'Nome da música - Artista - G\nOutra música - Artista - F#m'} style={{ minHeight: 160, textAlignVertical: 'top' }} />
            <Pilulas opcoes={[{ valor: 'titulo', rotulo: 'Música primeiro' }, { valor: 'artista', rotulo: 'Artista primeiro' }]} valor={ordem}
              aoEscolher={(o) => { setOrdem(o); setEscolhas({}); setDeixar({}); }} />
            <NomesDosLinks links={semNome} token={token} aoLer={(lidos) => { setTexto((t) => comNomes(t, lidos, ordem === 'artista')); setEscolhas({}); setDeixar({}); }} />
          </Cartao>
          {existentes.isError && <Aviso>Não consegui conferir as músicas que a igreja já tem. Confira a internet e tente de novo.</Aviso>}
          {linhas.length > 0 && existentes.data && (
            <Cartao titulo={`Confira: ${vao.length} de ${linhas.length} vão entrar${vaoCompletar.length > 0 ? `, ${vaoCompletar.length} para completar` : ''}`}>
              {linhas.map((l, n) => (
                <View key={n}>
                  <Declaracao valor={marcada(n)} aoMudar={(v) => setEscolhas((e) => ({ ...e, [n]: v }))}>
                    {[l.titulo, l.hino && `Cantor Cristão nº ${l.hino.numero}`, l.interprete, l.tom, l.bpm && `${l.bpm} BPM`, l.link && 'com link'].filter(Boolean).join(' · ')}
                  </Declaracao>
                  {situacao[n] !== 'nova' && <Texto suave>{situacao[n] === 'ja tem' ? l.hino?.musicaId ? 'Este hino já está no catálogo.' : 'Já existe uma música com esse nome ou com esse link.' : 'Repetida nesta lista.'}</Texto>}
                  {completa[n] && !marcada(n) && (
                    <Declaracao valor={!deixar[n]} aoMudar={(v) => setDeixar((d) => ({ ...d, [n]: !v }))}>{`Completar “${completa[n]!.musica.titulo}” com ${completa[n]!.oQue.join(', ')}`}</Declaracao>
                  )}
                  {parecida[n] && <Texto suave>{`Parece com “${parecida[n]}”, que já está no catálogo.`}</Texto>}
                  {l.sobra.length > 0 && <Texto suave>{`Vai ficar de fora: ${l.sobra.join(', ')}`}</Texto>}
                </View>
              ))}
            </Cartao>
          )}
          {existentes.data && vao.length > 0 && semArtista > 0 && (
            <Cartao titulo={semArtista === vao.length ? 'De onde vieram' : `Sem artista na lista: ${semArtista}`}>
              <CampoOrigem valor={origem} aoMudar={setOrigem} />
            </Cartao>
          )}
          {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
          {demais && <Aviso>{`Entram até ${MAXIMO_LOTE_MUSICAS} músicas por vez. Divida a lista em partes.`}</Aviso>}
          {vao.length > 0 && faltaOrigem && <Texto suave>Para salvar, diga de onde vieram as músicas sem artista.</Texto>}
          <Botao titulo={vao.length > 0 ? `Cadastrar ${vao.length} ${vao.length === 1 ? 'música' : 'músicas'}${vaoCompletar.length > 0 ? ` e completar ${vaoCompletar.length}` : ''}`
            : vaoCompletar.length > 0 ? `Completar ${vaoCompletar.length} ${vaoCompletar.length === 1 ? 'música' : 'músicas'}` : 'Cadastrar músicas'} onPress={() => salvar.mutate()}
            carregando={salvar.isPending} desabilitado={!existentes.data || vao.length + vaoCompletar.length === 0 || faltaOrigem || demais} />
        </>
      )}
    </Tela>
  );
}
