import { tr } from '@/lib/idioma';
import type { Musica, VersaoMusica, VersoesComLetra } from '@mgb/contratos';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { temArquivos } from '@/lib/musicas/arquivo-partitura';
import { Acao, Aviso, Fila, Links } from '@/lib/musicas/campos-musica';
import { resumoVersao, semCifra, textoUso } from '@/lib/musicas/dados';
import { LetraDaVersao } from '@/lib/musicas/letra-versao';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 10;
const comCifra = (v: VersoesComLetra) => new Set(v.versoes.filter((id) => !v.semAcordes.includes(id)));

/** As músicas da igreja sem cifra nem partitura, para escrever uma depois da outra. */
export default function MusicasSemCifra() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const pode = !!token && !!igrejaId;
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pode });
  const comLetra = useQuery({ queryKey: ['versoes-com-letra', igrejaId], queryFn: () => api.versoesComLetra(token!, igrejaId!), enabled: pode });
  // A lista é a de quando a tela abriu: salvar uma cifra não tira a música do lugar enquanto a pessoa confere.
  const [lista, setLista] = useState<{ musica: Musica; versao: VersaoMusica }[] | null>(null);
  const [quantas, setQuantas] = useState(PAGINA);
  const pronto = !musicas.isFetching && !comLetra.isFetching && musicas.data && comLetra.data;
  useEffect(() => { if (pronto) setLista((l) => l ?? semCifra(musicas.data!.itens, comCifra(comLetra.data!))); }, [pronto, musicas.data, comLetra.data]);
  const guardadas = comLetra.data ? comCifra(comLetra.data) : new Set<string>();
  const soLetra = new Set(comLetra.data?.semAcordes);
  const erro = musicas.isError || comLetra.isError;
  const mudou = (m: Musica) => {
    cliente.setQueryData(['musica', igrejaId, m.id], m);
    setLista((l) => l && l.map((x) => (x.musica.id === m.id ? { musica: m, versao: m.versoes.find((v) => v.id === x.versao.id) ?? x.versao } : x)));
    void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
  };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Cifras que faltam'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (pode && !lista && !erro)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre com a conta da sua igreja para ver as músicas.')}</Texto></Cartao>}
      {erro && !lista && <Aviso>{tr('Não consegui carregar as músicas. Confira a internet e tente de novo.')}</Aviso>}
      {lista?.length === 0 && <Cartao><Texto>{tr('Todas as músicas da igreja já têm cifra ou partitura.')}</Texto></Cartao>}
      {lista && lista.length > 0 && token && igrejaId && (
        <>
          <Texto suave>{tr('As dos próximos encontros vêm primeiro. Com a cifra guardada, o app muda o tom, mostra em Acompanhar e projeta a letra.')}</Texto>
          {temArquivos && <Fila><Acao titulo={tr('Tenho as cifras em arquivos')} aoTocar={() => router.push({ pathname: '/musicas-cifras', params: { igrejaId } })} /></Fila>}
          <Texto forte>{tr('{0} de {1} escritas agora', lista.filter((x) => guardadas.has(x.versao.id)).length, lista.length)}</Texto>
          {lista.slice(0, quantas).map(({ musica, versao }) => (
            <Cartao key={musica.id} titulo={musica.titulo} acao={guardadas.has(versao.id) ? <Etiqueta>{tr('Guardada')}</Etiqueta> : undefined}>
              <Texto suave>{[resumoVersao(versao), versao.tom && tr('tom {0}', versao.tom)].filter(Boolean).join(' · ')}</Texto>
              {textoUso(musica.uso) && <Texto suave>{textoUso(musica.uso)}</Texto>}
              {soLetra.has(versao.id) && <Texto suave>{tr('Já tem a letra. Faltam os acordes.')}</Texto>}
              <Links links={versao.links} />
              <LetraDaVersao versao={versao} outras={[]} musicaId={musica.id} titulo={musica.titulo} autores={musica.autores} token={token} igrejaId={igrejaId} lider={lider} aoGuardarMusica={mudou} />
            </Cartao>
          ))}
          {lista.length > quantas && <Acao titulo={tr('Mostrar mais ({0})', lista.length - quantas)} aoTocar={() => setQuantas((q) => q + PAGINA)} />}
        </>
      )}
    </Tela>
  );
}
