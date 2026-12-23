import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { pulsosDoCompasso } from '@/lib/musicas/dados';
import { comMetade, versoesRapidas, type VersaoRapida } from '@/lib/musicas/meio-tempo';
import { usarClique } from '@/lib/musicas/metronomo';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 40;
const conta = (n: number) => (n === 1 ? '1 versão' : `${n} versões`);

/** Só existe enquanto toca. Marcar a metade muda o clique na hora. */
function Clique({ bpm, compasso }: { bpm: number; compasso: string | null }) {
  usarClique({ bpm, pulsos: pulsosDoCompasso(compasso), tocando: true });
  return null;
}

/** Passa para a metade, de uma vez, o BPM das versões que vieram contadas em dobro. */
export default function AndamentoDasMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [ouvindo, setOuvindo] = useState<string | null>(null);
  const [quantas, setQuantas] = useState(PAGINA);
  const [feitas, setFeitas] = useState(0);
  const lista = useMemo(() => versoesRapidas(musicas.data?.itens ?? []), [musicas.data]);
  const vao = lista.filter((r) => marcadas.includes(r.versao.id));

  const mudar = useMutation({
    mutationFn: async (quais: VersaoRapida[]) => {
      setFeitas(0);
      for (const r of quais) {
        await api.salvarVersao(token!, igrejaId!, r.musica.id, comMetade(r), r.versao.id);
        setFeitas((n) => n + 1);
      }
    },
    onSuccess: () => setMarcadas([]),
    // Mesmo se parou no meio, as que já mudaram saem da lista e não caem pela metade de novo.
    onSettled: () => Promise.all(['musicas-igreja', 'musica', 'cultos', 'repertorios'].map((k) => cliente.invalidateQueries({ queryKey: [k, igrejaId] }))),
  });
  const mexer = (acao: () => void) => { if (mudar.isPending) return; mudar.reset(); acao(); };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Conferir o BPM', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && musicas.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre com a conta da sua igreja para conferir as músicas.</Texto></Cartao>}
      {musicas.isError && <Aviso>Não consegui carregar as músicas.</Aviso>}
      {mudar.isSuccess && <Cartao><Texto>{`Pronto, ${conta(feitas)} com metade do BPM.`}</Texto></Cartao>}
      {musicas.data && lista.length === 0 && <Cartao><Texto>Nenhuma versão com BPM de música animada para conferir.</Texto></Cartao>}
      {lista.length > 0 && (
        <>
          <Texto suave>Muito site conta o BPM em dobro. Toque em Ouvir e cante junto com o clique: se ele vai rápido demais, marque a música para usar a metade.</Texto>
          <Cartao titulo={`Animadas (${lista.length})`}>
            <Fila>
              {vao.length < lista.length && <Acao titulo={`Marcar todas (${lista.length})`} aoTocar={() => mexer(() => setMarcadas(lista.map((r) => r.versao.id)))} />}
              {vao.length > 0 && <Acao titulo="Desmarcar" aoTocar={() => mexer(() => setMarcadas([]))} />}
            </Fila>
            {lista.slice(0, quantas).map((r) => {
              const id = r.versao.id;
              const ativa = marcadas.includes(id);
              const toca = ouvindo === id;
              const nome = `${r.musica.titulo}, ${r.versao.nome}`;
              return (
                <View key={id} style={estilos.linha}>
                  <Pressable accessibilityRole="checkbox" aria-checked={ativa} accessibilityLabel={`${nome}: usar ${r.metade} BPM em vez de ${r.bpm}`} disabled={mudar.isPending} style={estilos.escolha}
                    onPress={() => mexer(() => setMarcadas((v) => (ativa ? v.filter((x) => x !== id) : [...v, id])))}>
                    <View style={[estilos.caixa, ativa && estilos.cheia]} />
                    <View style={{ flex: 1 }}>
                      <Texto forte={ativa}>{r.musica.titulo}</Texto>
                      <Texto suave>{`${r.versao.nome} · ${ativa ? `${r.metade} BPM, era ${r.bpm}` : `${r.bpm} BPM`}`}</Texto>
                    </View>
                  </Pressable>
                  <Acao titulo={toca ? 'Parar' : 'Ouvir'} rotulo={toca ? `Parar o clique de ${nome}` : `Ouvir o clique de ${nome}`} aoTocar={() => setOuvindo(toca ? null : id)} />
                  {toca && <Clique bpm={ativa ? r.metade : r.bpm} compasso={r.versao.compasso} />}
                </View>
              );
            })}
            {lista.length > quantas && <Acao titulo={`Mostrar mais (${lista.length - quantas})`} aoTocar={() => setQuantas((q) => q + PAGINA)} />}
          </Cartao>
          {mudar.isPending && <Texto suave>{`${feitas} de ${conta(mudar.variables.length)}…`}</Texto>}
          {mudar.isError && <Aviso>{`${mudar.error.message} ${feitas > 0 ? `${conta(feitas)} já ${feitas === 1 ? 'mudou' : 'mudaram'}. ` : ''}Toque de novo para continuar.`}</Aviso>}
          <Botao titulo={vao.length === 0 ? 'Usar a metade' : `Usar a metade em ${conta(vao.length)}`} onPress={() => mudar.mutate(vao)} carregando={mudar.isPending} desabilitado={vao.length === 0} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  escolha: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 44, paddingVertical: 6 },
  caixa: { width: 22, height: 22, borderWidth: 2, borderColor: cores.campoBorda, borderRadius: 6, backgroundColor: cores.cartao },
  cheia: { backgroundColor: cores.primaria, borderColor: cores.primaria },
});
