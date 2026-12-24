import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api, ErroApi } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { escolherArquivo, temArquivos } from '@/lib/musicas/arquivo-partitura';
import { Aviso, CampoOrigem, musicaVazia } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { linhasDaPlanilha } from '@/lib/musicas/ler-planilha';
import { versoesRapidas } from '@/lib/musicas/meio-tempo';
import { destinosDaPlanilha, musicasDaTabela, paraCriar, type DestinoLido, type MusicaLida, type PlanilhaLida } from '@/lib/musicas/planilha-de-musicas';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Em partes, para uma lista grande não passar do tamanho que a API aceita. */
const POR_VEZ = 100;
const quantas = (n: number, uma: string, varias: string) => `${n} ${n === 1 ? uma : varias}`;

const explica = (d: DestinoLido): string | null => (d.tipo === 'ja tem' ? tr('A igreja já tem, com todas as versões.')
  : d.tipo === 'completar' ? tr('A igreja já tem. {0}: {1}.', d.faltam.length === 1 ? tr('Entra a versão que falta') : tr('Entram as versões que faltam'), d.faltam.map((v) => v.nome).join(', '))
    : d.mesmoNome ? tr('Tem outra com o mesmo nome, de outro artista. Entra separada, e dá para juntar depois.') : null);

/** Traz a planilha que a igreja já usa, com todas as versões de cada música. */
export default function MusicasPorPlanilha() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const [lida, setLida] = useState<PlanilhaLida | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [fora, setFora] = useState<ReadonlySet<MusicaLida>>(new Set());
  const [origem, setOrigem] = useState(musicaVazia);
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const destinos = useMemo(() => destinosDaPlanilha(lida?.musicas ?? [], existentes.data?.itens ?? []), [lida, existentes.data]);
  const vao = (lida?.musicas ?? []).flatMap((m, n) => (destinos[n]!.tipo !== 'ja tem' && !fora.has(m) ? [{ m, d: destinos[n]! }] : []));
  const versoes = vao.reduce((n, { m, d }) => n + (d.tipo === 'completar' ? d.faltam.length : m.versoes.length), 0);
  const rapidas = useMemo(() => versoesRapidas(existentes.data?.itens ?? []).length, [existentes.data]);
  const semArtista = vao.filter(({ m, d }) => d.tipo === 'nova' && !m.interprete && m.origem.length < 3).length;
  const faltaOrigem = semArtista > 0 && origem.origem.trim().length < 3;

  const escolher = async () => {
    setErro(null);
    try {
      const linhas = await escolherArquivo('.xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', async (a) => linhasDaPlanilha(await a.arrayBuffer()));
      if (!linhas) return;
      const nova = musicasDaTabela(linhas);
      salvar.reset();
      setFora(new Set());
      setLida(nova);
      if (!nova) setErro(tr('Não achei o nome das colunas. A primeira linha precisa dizer o que é cada uma, como “Nome da música”, “Artista” e “Tom”.'));
      else if (nova.musicas.length === 0) setErro(tr('A planilha não tem nenhuma música.'));
    } catch (e) { setErro(e instanceof Error ? e.message : tr('Não consegui ler a planilha.')); }
  };

  const salvar = useMutation({
    mutationFn: async () => {
      const novas = vao.filter(({ d }) => d.tipo === 'nova').map(({ m }) => paraCriar(m, origem.origem));
      for (let i = 0; i < novas.length; i += POR_VEZ) await api.criarMusicasEmLote(token!, igrejaId!, novas.slice(i, i + POR_VEZ));
      for (const { d } of vao) if (d.tipo === 'completar') for (const v of d.faltam) await api.salvarVersao(token!, igrejaId!, d.musica.id, v);
      return { musicas: vao.length, versoes };
    },
    // Parou no meio: relê as músicas, e o que já entrou aparece como "já tem" antes de tentar de novo.
    onSettled: async () => {
      for (const chave of ['musica', 'cultos', 'repertorios']) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
    },
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Trazer planilha'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre numa igreja pelo Perfil para cadastrar músicas.')}</Texto></Cartao>}
      {!temArquivos && <Cartao><Texto>{tr('Para trazer a planilha, abra o MyGospelBand no navegador.')}</Texto></Cartao>}
      {igrejaId && token && temArquivos && (
        <>
          {salvar.isSuccess && (
            <Cartao titulo={tr('Pronto')}>
              <Texto>{tr('{0}, com {1}.', quantas(salvar.data.musicas, tr('música entrou'), tr('músicas entraram')), quantas(salvar.data.versoes, tr('versão'), tr('versões')))}</Texto>
              {rapidas > 0 && (
                <>
                  <Texto suave>{tr('{0} com BPM de música animada. Muita planilha conta em dobro: vale conferir antes de usar o metrônomo.', quantas(rapidas, tr('versão está'), tr('versões estão')))}</Texto>
                  <Botao titulo={tr('Conferir o BPM')} onPress={() => router.replace({ pathname: '/musicas-andamento', params: { igrejaId } })} />
                </>
              )}
              <Botao secundario={rapidas > 0} titulo={tr('Ver as músicas')} onPress={() => router.replace('/musicas')} />
              <Botao secundario titulo={tr('Escrever as cifras que faltam')} onPress={() => router.replace({ pathname: '/musicas-sem-cifra', params: { igrejaId } })} />
            </Cartao>
          )}
          <Cartao titulo={tr('Escolha a planilha')}>
            <Texto suave>{tr('Do Excel (.xlsx) ou .csv. Uma linha por versão, e a primeira linha com o nome das colunas. Entram nome, artista, versão, tom, BPM, duração, observações e links.')}</Texto>
            <Botao secundario={!!lida} titulo={lida ? tr('Escolher outra planilha') : tr('Escolher a planilha')} onPress={() => void escolher()} desabilitado={salvar.isPending} />
            {erro && <Aviso>{erro}</Aviso>}
          </Cartao>
          {existentes.isError && <Aviso>{tr('Não consegui conferir as músicas que a igreja já tem. Confira a internet e tente de novo.')}</Aviso>}
          {!!lida && lida.musicas.length > 0 && existentes.data && !salvar.isSuccess && (
            <>
              <Cartao titulo={tr('Confira: {0} de {1}', vao.length, quantas(lida.musicas.length, tr('música'), tr('músicas')))}>
                {lida.semNome > 0 && <Texto suave>{tr('{0} sem nome de música {1} de fora.', quantas(lida.semNome, 'linha', 'linhas'), lida.semNome === 1 ? tr('fica') : tr('ficam'))}</Texto>}
                {lida.musicas.map((m, n) => {
                  const d = destinos[n]!;
                  const nota = explica(d);
                  const texto = [m.titulo, m.interprete].filter(Boolean).join(' · ');
                  return (
                    <View key={n} style={{ gap: espaco.p / 2 }}>
                      {d.tipo === 'ja tem' ? <Texto>{texto}</Texto>
                        : <Declaracao valor={!fora.has(m)} aoMudar={(v) => setFora((f) => { const novo = new Set(f); if (v) novo.delete(m); else novo.add(m); return novo; })}>{texto}</Declaracao>}
                      <Texto suave>{m.versoes.map((v) => [v.nome, v.tom].filter(Boolean).join(' ')).join(' · ')}</Texto>
                      {nota && <Texto suave>{nota}</Texto>}
                    </View>
                  );
                })}
              </Cartao>
              {semArtista > 0 && <Cartao titulo={tr('Sem artista na planilha: {0}', semArtista)}><CampoOrigem valor={origem} aoMudar={setOrigem} /></Cartao>}
              {salvar.isError && <Aviso>{tr('{0} O que já entrou aparece acima como cadastrado.', salvar.error instanceof ErroApi ? salvar.error.message : tr('Confira a internet e tente de novo.'))}</Aviso>}
              {faltaOrigem && <Texto suave>{tr('Para salvar, diga de onde vieram as músicas sem artista.')}</Texto>}
              <Botao titulo={vao.length > 0 ? tr('Trazer {0} e {1}', quantas(vao.length, tr('música'), tr('músicas')), quantas(versoes, tr('versão'), tr('versões'))) : tr('Nada para trazer')}
                onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={vao.length === 0 || faltaOrigem} />
            </>
          )}
        </>
      )}
    </Tela>
  );
}
