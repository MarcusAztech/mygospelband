import { MAXIMO_LOTE_MUSICAS, type DadosDoLink } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Aviso, CampoOrigem, musicaVazia } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { comNomes, lerListaColada, linksSemNome, musicaDaLinha, situacoes } from '@/lib/musicas/lista-colada';
import { parecidasCom } from '@/lib/musicas/nomes-parecidos';
import { Pilulas } from '@/lib/pilulas';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const LINKS_POR_VEZ = 40;

/** Cola a lista que a igreja já tem, confere e cadastra tudo de uma vez. */
export default function MusicasPorLista() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const [texto, setTexto] = useState('');
  const [ordem, setOrdem] = useState<'titulo' | 'artista'>('titulo');
  // O que a pessoa marcou ou desmarcou na mão, pela posição na lista. Mudou o texto, recomeça.
  const [escolhas, setEscolhas] = useState<Record<number, boolean>>({});
  const [origem, setOrigem] = useState(musicaVazia);
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const linhas = useMemo(() => lerListaColada(texto, ordem === 'artista'), [texto, ordem]);
  const situacao = useMemo(() => situacoes(linhas, (existentes.data?.itens ?? []).map((m) => m.titulo)), [linhas, existentes.data]);
  const parecida = useMemo(() => linhas.map((l, n) => (situacao[n] === 'nova' ? parecidasCom(l.titulo, existentes.data?.itens ?? [])[0]?.titulo : undefined)), [linhas, situacao, existentes.data]);
  const marcada = (n: number) => escolhas[n] ?? situacao[n] === 'nova';
  const vao = linhas.filter((_, n) => marcada(n));
  const semArtista = vao.filter((l) => !l.interprete).length;
  const faltaOrigem = semArtista > 0 && origem.origem.trim().length < 3;
  const demais = vao.length > MAXIMO_LOTE_MUSICAS;

  const semNome = useMemo(() => linksSemNome(texto), [texto]);
  const lerLinks = useMutation({
    mutationFn: async () => {
      const lidos: DadosDoLink[] = [];
      // De quatro em quatro, para não disparar dezenas de pedidos juntos.
      for (let i = 0; i < Math.min(semNome.length, LINKS_POR_VEZ); i += 4) {
        lidos.push(...await Promise.all(semNome.slice(i, i + 4).map((url) => api.lerLink(token!, url))));
      }
      return lidos;
    },
    onSuccess: (lidos) => { setTexto((t) => comNomes(t, lidos, ordem === 'artista')); setEscolhas({}); },
  });
  const naoLidos = (lerLinks.data ?? []).filter((d) => !d.titulo && semNome.includes(d.url)).length;

  const salvar = useMutation({
    mutationFn: () => api.criarMusicasEmLote(token!, igrejaId!, vao.map((l) => musicaDaLinha(l, origem.origem))),
    onSuccess: async () => {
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
            <Texto suave>Uma música por linha, da planilha, do bloco de notas ou do grupo. Artista, tom e BPM são opcionais. Também vale colar só os links do YouTube, do Spotify ou do Cifra Club.</Texto>
            <Campo value={texto} onChangeText={(t) => { setTexto(t); setEscolhas({}); }} multiline accessibilityLabel="Lista de músicas"
              placeholder={'Nome da música - Artista - G\nOutra música - Artista - F#m'} style={{ minHeight: 160, textAlignVertical: 'top' }} />
            <Pilulas opcoes={[{ valor: 'titulo', rotulo: 'Música primeiro' }, { valor: 'artista', rotulo: 'Artista primeiro' }]} valor={ordem}
              aoEscolher={(o) => { setOrdem(o); setEscolhas({}); }} />
            {semNome.length > naoLidos && (
              <Botao secundario titulo={semNome.length === 1 ? 'Buscar o nome de 1 link' : `Buscar os nomes de ${semNome.length} links`} onPress={() => lerLinks.mutate()} carregando={lerLinks.isPending} />
            )}
            {lerLinks.isError && <Aviso>{lerLinks.error.message}</Aviso>}
            {naoLidos > 0 && <Aviso>{`${naoLidos === 1 ? '1 link não disse' : `${naoLidos} links não disseram`} o nome da música. Escreva o nome antes do link, na mesma linha.`}</Aviso>}
          </Cartao>
          {existentes.isError && <Aviso>Não consegui conferir as músicas que a igreja já tem. Confira a internet e tente de novo.</Aviso>}
          {linhas.length > 0 && existentes.data && (
            <Cartao titulo={`Confira: ${vao.length} de ${linhas.length} vão entrar`}>
              {linhas.map((l, n) => (
                <View key={n}>
                  <Declaracao valor={marcada(n)} aoMudar={(v) => setEscolhas((e) => ({ ...e, [n]: v }))}>
                    {[l.titulo, l.interprete, l.tom, l.bpm && `${l.bpm} BPM`, l.link && 'com link'].filter(Boolean).join(' · ')}
                  </Declaracao>
                  {situacao[n] !== 'nova' && <Texto suave>{situacao[n] === 'ja tem' ? 'A igreja já tem uma música com esse nome.' : 'Repetida nesta lista.'}</Texto>}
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
          <Botao titulo={vao.length > 0 ? `Cadastrar ${vao.length} ${vao.length === 1 ? 'música' : 'músicas'}` : 'Cadastrar músicas'} onPress={() => salvar.mutate()}
            carregando={salvar.isPending} desabilitado={!existentes.data || vao.length === 0 || faltaOrigem || demais} />
        </>
      )}
    </Tela>
  );
}
