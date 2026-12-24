import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { CamposDaBusca } from '@/lib/musicas/achar-musica';
import { Acao, Aviso, BuscaELinks, CampoBpm, EscolherTemas, Rotulo } from '@/lib/musicas/campos-musica';
import { paraGravar, perguntas, semResposta } from '@/lib/musicas/completar';
import { duracaoTexto, lerDuracao, paraCompletar, resumoVersao, textoUso, versaoPrincipal } from '@/lib/musicas/dados';
import { SeletorTom } from '@/lib/seletor-tom';
import { cores, espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Completa o cadastro de música em música, começando pelas que já estão marcadas para os próximos cultos. */
export default function CompletarMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  // A fila é a de quando a tela abriu: salvar uma música não muda a ordem das outras no meio do caminho.
  const [fila, setFila] = useState<Musica[] | null>(null);
  const [n, setN] = useState(0);
  const [salvas, setSalvas] = useState(0);
  const { data, isFetching } = musicas;
  useEffect(() => { if (data && !isFetching) setFila((f) => f ?? paraCompletar(data.itens)); }, [data, isFetching]);
  const atual = fila?.[n];

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Completar músicas'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && !fila && !musicas.isError)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre com a conta da sua igreja para completar as músicas.')}</Texto></Cartao>}
      {musicas.isError && !fila && <Aviso>{tr('Não consegui carregar as músicas.')}</Aviso>}
      {atual && token && igrejaId && (
        <Completar key={atual.id} musica={atual} onde={tr('{0} de {1}', n + 1, fila!.length)} token={token} igrejaId={igrejaId}
          seguir={(salvou) => { if (salvou) setSalvas((s) => s + 1); setN((x) => x + 1); }} />
      )}
      {fila && !atual && (
        <>
          <TicoDiz>{fila.length === 0 ? tr('Tá tudo completo. Assim eu fico sem ter do que reclamar.')
            : tr('Fim da fila: {0}. O que ficou para trás dá para completar outro dia.', salvas === 0 ? tr('nenhuma música salva') : salvas === 1 ? tr('1 música salva') : tr('{0} músicas salvas', salvas))}</TicoDiz>
          <Botao titulo={tr('Voltar para as músicas')} onPress={() => router.navigate('/musicas')} />
        </>
      )}
    </Tela>
  );
}

function Completar({ musica, onde, token, igrejaId, seguir }: { musica: Musica; onde: string; token: string; igrejaId: string; seguir: (salvou: boolean) => void }) {
  const cliente = useQueryClient();
  const [r, setR] = useState(semResposta);
  const [procurando, setProcurando] = useState(false);
  const por = (p: Partial<typeof r>) => setR((v) => ({ ...v, ...p }));
  const falta = perguntas(musica);
  const versao = versaoPrincipal(musica);
  const uso = textoUso(musica.uso);
  const gravar = paraGravar(musica, r);
  const salvar = useMutation({
    mutationFn: async () => {
      if (gravar!.musica) await api.alterarMusica(token, igrejaId, musica.id, gravar!.musica);
      if (gravar!.versao) await api.salvarVersao(token, igrejaId, musica.id, gravar!.versao.corpo, gravar!.versao.id);
    },
    onSuccess: () => {
      for (const chave of ['musicas-igreja', 'musica', 'cultos', 'repertorios', 'relatorio-musicas']) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
      seguir(true);
    },
  });

  return (
    <Cartao titulo={musica.titulo} acao={<Etiqueta>{onde}</Etiqueta>}>
      {versao && <Texto suave>{resumoVersao(versao)}</Texto>}
      {uso && <Texto suave>{uso}</Texto>}
      {(falta.interprete || falta.duracao) && (procurando ? (
        <CamposDaBusca token={token} inicial={`${musica.titulo} ${versao?.interprete ?? ''}`.trim()} aoEscolher={(e) => {
          por({
            ...(falta.interprete && e.interprete ? { interprete: e.interprete } : {}),
            ...(falta.duracao && e.duracaoSegundos ? { duracao: duracaoTexto(e.duracaoSegundos) } : {}),
          });
          setProcurando(false);
        }} />
      ) : <Acao titulo={tr('Procurar artista e duração')} aoTocar={() => setProcurando(true)} />)}
      {falta.links && (
        <BuscaELinks links={r.links} aoMudar={(links) => por({ links })} token={token} termo={`${musica.titulo} ${versao?.interprete ?? r.interprete}`.trim()}
          aoLerLink={(d) => setR((v) => ({ ...v, interprete: v.interprete || (falta.interprete && d.interprete) || '' }))} />
      )}
      {falta.tom && <SeletorTom valor={r.tom} aoMudar={(tom) => por({ tom })} rotulo={tr('Tom em que a igreja toca')} />}
      {falta.bpm && (
        <>
          <Rotulo>{tr('Andamento (BPM)')}</Rotulo>
          <CampoBpm valor={r.bpm} aoMudar={(bpm) => por({ bpm })} />
        </>
      )}
      {falta.interprete && (
        <>
          <Rotulo>{tr('Quem canta na gravação')}</Rotulo>
          <Campo accessibilityLabel={tr('Quem canta na gravação')} value={r.interprete} onChangeText={(interprete) => por({ interprete })} placeholder={tr('Artista ou ministério')} maxLength={120} />
        </>
      )}
      {falta.duracao && (
        <>
          <Rotulo>{tr('Duração')}</Rotulo>
          <Campo accessibilityLabel={tr('Duração')} value={r.duracao} onChangeText={(duracao) => por({ duracao })} placeholder="5:12" keyboardType="numbers-and-punctuation" />
          {lerDuracao(r.duracao) === undefined && <Aviso>{tr('Use minutos e segundos, como 5:12.')}</Aviso>}
        </>
      )}
      {falta.autores && (
        <>
          <Rotulo>{tr('Quem compôs (separe por vírgula)')}</Rotulo>
          <Campo accessibilityLabel={tr('Quem compôs')} value={r.autores} onChangeText={(autores) => por({ autores })} placeholder={tr('Compositores')} />
        </>
      )}
      {falta.temas && (
        <>
          <Rotulo>{tr('Momento e assunto')}</Rotulo>
          <EscolherTemas valor={r.temas} aoMudar={(temas) => por({ temas })} />
        </>
      )}
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <View style={{ gap: espaco.p }}>
        <Botao titulo={tr('Salvar e ir para a próxima')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!gravar} />
        <Botao secundario titulo={tr('Pular')} onPress={() => seguir(false)} desabilitado={salvar.isPending} />
      </View>
    </Cartao>
  );
}
