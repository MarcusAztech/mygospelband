import type { Repertorio } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao } from '@/lib/musicas/campos-musica';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Repertórios prontos da igreja e os que já foram tocados. */
export default function Repertorios() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const lista = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token!, igrejaId!), enabled: !!igrejaId });
  const [quantos, setQuantos] = useState(10);
  const abrir = (r: Repertorio) => router.push({ pathname: '/repertorio/[id]', params: { id: r.id, igrejaId: igrejaId! } });
  const prontos = lista.data?.itens.filter((r) => !r.cultoId) ?? [];
  const tocados = lista.data?.itens.filter((r) => r.cultoId) ?? [];

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Repertórios', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && lista.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>Entre numa igreja pelo Perfil para ver os repertórios.</Texto></Cartao>}
      {lista.isError && <Cartao><Texto>{lista.error.message}</Texto></Cartao>}
      {lider && <Botao titulo="Montar um repertório do zero" onPress={() => router.push({ pathname: '/repertorio/[id]', params: { id: 'novo', igrejaId: igrejaId! } })} />}
      {lista.data && prontos.length === 0 && (
        <TicoDiz>{lider ? 'Monta uma lista pronta para a ceia ou o domingo à noite. Na hora do culto é só puxar.' : 'A liderança ainda não guardou nenhum repertório pronto.'}</TicoDiz>
      )}
      {prontos.map((r) => (
        <Cartao key={r.id} titulo={r.nome} acao={lider ? <Acao titulo="Editar" aoTocar={() => abrir(r)} /> : undefined}><Itens r={r} /></Cartao>
      ))}
      {tocados.length > 0 && <Texto forte>Usados nos cultos</Texto>}
      {tocados.slice(0, quantos).map((r) => <Cartao key={r.id} titulo={dataBonita(r.cultoData!)}><Itens r={r} /></Cartao>)}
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
