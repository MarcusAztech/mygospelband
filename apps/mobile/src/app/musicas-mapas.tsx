import { mapaEscrito } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { comMapa, mapasProntos, type MapaPronto } from '@/lib/musicas/sem-mapa';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 40;
const conta = (n: number) => (n === 1 ? '1 mapa' : `${n} mapas`);

/** Monta de uma vez o mapa das versões em que a cifra ou a letra já diz as partes. */
export default function MapasDasMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const pode = !!token && !!igrejaId && lider;
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pode });
  const letras = useQuery({ queryKey: ['letras-da-igreja', igrejaId], queryFn: () => api.letrasDaIgreja(token!, igrejaId!), enabled: pode, gcTime: 0 });
  // Todas entram marcadas: nenhuma tem mapa, e nada do que a banda montou é trocado.
  const [tiradas, setTiradas] = useState<string[]>([]);
  const [quantas, setQuantas] = useState(PAGINA);
  const [feitas, setFeitas] = useState(0);
  const lista = useMemo(() => mapasProntos(musicas.data?.itens ?? [], letras.data ?? []), [musicas.data, letras.data]);
  const vao = lista.filter((r) => !tiradas.includes(r.versao.id));

  const guardar = useMutation({
    mutationFn: async (quais: MapaPronto[]) => {
      setFeitas(0);
      for (const r of quais) {
        await api.salvarVersao(token!, igrejaId!, r.musica.id, comMapa(r), r.versao.id);
        setFeitas((n) => n + 1);
      }
    },
    // Mesmo se parou no meio, as que já têm mapa saem da lista.
    onSettled: () => Promise.all(['musicas-igreja', 'musica', 'cultos', 'repertorios', 'letras-culto'].map((k) => cliente.invalidateQueries({ queryKey: [k, igrejaId] }))),
  });
  const mexer = (acao: () => void) => { if (guardar.isPending) return; guardar.reset(); acao(); };
  const erro = musicas.isError || letras.isError;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Montar os mapas', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (pode && !erro && (musicas.isPending || letras.isPending))) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre com a conta da sua igreja para montar os mapas.</Texto></Cartao>}
      {!carregando && !!igrejaId && !lider && <Cartao><Texto>Só a liderança monta os mapas de várias músicas de uma vez. Em cada música, qualquer pessoa da banda pode montar o dela.</Texto></Cartao>}
      {erro && <Aviso>Não consegui carregar as músicas e as cifras. Confira a internet e tente de novo.</Aviso>}
      {guardar.isSuccess && <Cartao><Texto>{`Pronto, ${conta(feitas)} ${feitas === 1 ? 'guardado' : 'guardados'}.`}</Texto></Cartao>}
      {musicas.data && letras.data && lista.length === 0 && !guardar.isSuccess && (
        <Cartao><Texto>Nenhum mapa para montar. Aparecem aqui as músicas sem mapa que têm as partes escritas na letra ou na cifra, como [Verso] e [Refrão].</Texto></Cartao>
      )}
      {lista.length > 0 && (
        <>
          <Texto suave>O mapa é a ordem das partes. Com ele, a banda usa a faixa guia, a luz do palco e o arranjo de cada culto. Tirei a ordem das partes escritas em cada letra. Desmarque a que não estiver certa.</Texto>
          <Cartao titulo={`Sem mapa (${lista.length})`}>
            <Fila>
              {vao.length > 0 ? <Acao titulo="Desmarcar todas" aoTocar={() => mexer(() => setTiradas(lista.map((r) => r.versao.id)))} />
                : <Acao titulo={`Marcar todas (${lista.length})`} aoTocar={() => mexer(() => setTiradas([]))} />}
            </Fila>
            {lista.slice(0, quantas).map((r) => {
              const id = r.versao.id;
              return (
                <View key={id}>
                  <Declaracao valor={!tiradas.includes(id)} aoMudar={() => mexer(() => setTiradas((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id])))}>{`${r.musica.titulo} · ${r.versao.nome}`}</Declaracao>
                  <Texto suave>{mapaEscrito(r.mapa)}</Texto>
                  {r.fora.length > 0 && <Texto suave>{`Ficou de fora: ${r.fora.join(', ')}.`}</Texto>}
                </View>
              );
            })}
            {lista.length > quantas && <Acao titulo={`Mostrar mais (${lista.length - quantas})`} aoTocar={() => setQuantas((q) => q + PAGINA)} />}
          </Cartao>
          {guardar.isPending && <Texto suave>{`${feitas} de ${conta(guardar.variables.length)}…`}</Texto>}
          {guardar.isError && <Aviso>{`${guardar.error.message} ${feitas > 0 ? `${conta(feitas)} já ${feitas === 1 ? 'entrou' : 'entraram'}. ` : ''}Toque de novo para continuar.`}</Aviso>}
          <Botao titulo={vao.length === 0 ? 'Guardar os mapas' : `Guardar ${conta(vao.length)}`} onPress={() => guardar.mutate(vao)} carregando={guardar.isPending} desabilitado={vao.length === 0} />
        </>
      )}
    </Tela>
  );
}
