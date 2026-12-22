import type { Repertorio } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { nomeDoEvento } from '@/lib/evento';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao } from '@/lib/musicas/campos-musica';
import { cultosVazios } from '@/lib/musicas/planejar-semanas';
import { proximosEncontros } from '@/lib/musicas/proximos';
import { UsarEm } from '@/lib/musicas/usar-em';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Os repertórios que vêm, os prontos da igreja e os que já foram tocados. */
export default function Repertorios() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const lista = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token!, igrejaId!), enabled: !!igrejaId });
  const [quantos, setQuantos] = useState(10);
  const abrir = (r: Repertorio) => router.push({ pathname: '/repertorio/[id]', params: { id: r.id, igrejaId: igrejaId! } });
  const prontos = lista.data?.itens.filter((r) => !r.cultoId) ?? [];
  const agora = new Date();
  // Os que ainda vão acontecer ficam na parte de cima, com as datas repetidas.
  const tocados = lista.data?.itens.filter((r) => r.cultoData && new Date(r.cultoData) < agora) ?? [];
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId!), enabled: !!igrejaId });
  const proximos = proximosEncontros(cultos.data?.itens ?? [], agora);
  const [quantosProximos, setQuantosProximos] = useState(4);
  const usarEm = (r: Repertorio) => lider && <UsarEm repertorio={r} encontros={proximos.map((p) => p.culto)} igrejaId={igrejaId!} token={token!} />;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Repertórios', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && lista.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre numa igreja pelo Perfil para ver os repertórios.</Texto></Cartao>}
      {lista.isError && <Cartao><Texto>{lista.error.message}</Texto></Cartao>}
      {proximos.length > 0 && <Texto forte>Próximos encontros</Texto>}
      {proximos.slice(0, quantosProximos).map(({ culto, musicas }) => (
        <Cartao key={culto.id} titulo={dataBonita(culto.data)}
          acao={<Acao titulo={musicas.length === 0 && lider ? 'Montar' : 'Abrir'} rotulo={`${musicas.length === 0 && lider ? 'Montar' : 'Abrir'} o repertório de ${dataBonita(culto.data)}`}
            aoTocar={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId: igrejaId! } })} />}>
          {culto.tipo !== 'culto' && <Texto suave>{nomeDoEvento(culto)}</Texto>}
          {musicas.length === 0 && <Texto suave>Ainda sem músicas.</Texto>}
          {musicas.map((m, n) => (
            <View key={n}>
              <Texto>{`${n + 1}. ${m.titulo}${m.tom ? ` · ${m.tom}` : ''}`}</Texto>
              {m.tambem.length > 0 && <Texto suave>{`Também em ${m.tambem.map(dataBonita).join(' e ')}`}</Texto>}
            </View>
          ))}
        </Cartao>
      ))}
      {lider && cultosVazios(cultos.data?.itens ?? [], agora).length > 1 && (
        <Botao secundario titulo="Sugerir as próximas semanas" onPress={() => router.push({ pathname: '/repertorios-semanas', params: { igrejaId: igrejaId! } })} />
      )}
      {proximos.length > quantosProximos && <Botao secundario titulo="Ver mais encontros" onPress={() => setQuantosProximos((q) => q + 8)} />}
      {(prontos.length > 0 || lider) && lista.data && <Texto forte>Repertórios prontos</Texto>}
      {lider && <Botao titulo="Montar um repertório do zero" onPress={() => router.push({ pathname: '/repertorio/[id]', params: { id: 'novo', igrejaId: igrejaId! } })} />}
      {lista.data && prontos.length === 0 && (
        <TicoDiz>{lider ? 'Monta uma lista pronta para a ceia ou o domingo à noite. Na hora do culto é só puxar.' : 'A liderança ainda não guardou nenhum repertório pronto.'}</TicoDiz>
      )}
      {prontos.map((r) => (
        <Cartao key={r.id} titulo={r.nome} acao={lider ? <Acao titulo="Editar" aoTocar={() => abrir(r)} /> : undefined}><Itens r={r} />{usarEm(r)}</Cartao>
      ))}
      {tocados.length > 0 && <Texto forte>Usados nos cultos</Texto>}
      {tocados.slice(0, quantos).map((r) => <Cartao key={r.id} titulo={dataBonita(r.cultoData!)}><Itens r={r} />{usarEm(r)}</Cartao>)}
      {tocados.length > quantos && <Botao secundario titulo="Mostrar mais" onPress={() => setQuantos((q) => q + 10)} />}
    </Tela>
  );
}

function Itens({ r }: { r: Repertorio }) {
  if (r.itens.length === 0) return <Texto suave>Sem músicas.</Texto>;
  return (
    <>
      {r.itens.map((i) => (
        <Texto key={i.ordem}>{`${i.ordem}. ${i.titulo}${i.tom ? ` · ${i.tom}` : ''}${i.versao ? ` · ${i.versao.nome}` : ''}`}</Texto>
      ))}
    </>
  );
}
