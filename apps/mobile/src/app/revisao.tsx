import type { FilaRevisao } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Avisos de problema do banco "Da comunidade": retirar a música ou manter. */
export default function Revisao() {
  const { token } = useSessao();
  const fila = useQuery({ queryKey: ['revisao', token], queryFn: () => api.revisao(token!), enabled: !!token, retry: false });
  const vazia = fila.data?.denuncias.length === 0;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Avisos da comunidade', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {!!token && fila.isPending && <ActivityIndicator color={cores.primaria} />}
      {(!token || fila.isError) && <Cartao><Texto>{fila.error?.message ?? 'Entre com a conta de revisor.'}</Texto></Cartao>}
      {vazia && <TicoDiz>Nenhum aviso. Pode afinar o violão em paz.</TicoDiz>}
      {token && fila.data?.denuncias.map((d) => <CartaoAviso key={d.id} aviso={d} token={token} />)}
    </Tela>
  );
}

function useAtualizar() {
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: ['revisao'] });
}

function CartaoAviso({ aviso: d, token }: { aviso: FilaRevisao['denuncias'][number]; token: string }) {
  const decidir = useMutation({ mutationFn: (retirar: boolean) => api.decidirDenuncia(token, d.id, retirar), onSuccess: useAtualizar() });
  return (
    <Cartao titulo={d.titulo} acao={<Etiqueta tom="alerta">Problema avisado</Etiqueta>}>
      <Texto>{d.motivo}</Texto>
      {d.autorizadoPor && <Texto suave>{`Autorizada por ${d.autorizadoPor}. ${d.comprovacao ?? ''}`}</Texto>}
      {d.igreja && <Texto suave>{`Publicada por ${d.enviadaPor ?? 'conta apagada'}, ${d.igreja}`}</Texto>}
      {decidir.isError && <Aviso>{decidir.error.message}</Aviso>}
      <Botao titulo="Retirar da comunidade" onPress={() => decidir.mutate(true)} carregando={decidir.isPending} />
      <Acao titulo="Está tudo certo, manter" aoTocar={() => decidir.mutate(false)} />
    </Cartao>
  );
}
