import type { FilaRevisao, PedidoRetirada } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Acao, Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Avisos de problema do banco "Da comunidade" e pedidos de retirada de letra ou partitura. */
export default function Revisao() {
  const { token } = useSessao();
  const fila = useQuery({ queryKey: ['revisao', token], queryFn: () => api.revisao(token!), enabled: !!token, retry: false });
  const pedidos = useQuery({ queryKey: ['revisao', 'pedidos', token], queryFn: () => api.pedidosRetirada(token!), enabled: !!token && fila.isSuccess });
  const vazia = fila.data?.denuncias.length === 0 && pedidos.data?.itens.length === 0;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Avisos e pedidos', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {!!token && fila.isPending && <ActivityIndicator color={cores.primaria} />}
      {(!token || fila.isError) && <Cartao><Texto>{fila.error?.message ?? 'Entre com a conta de revisor.'}</Texto></Cartao>}
      {vazia && <TicoDiz>Nenhum aviso nem pedido. Pode afinar o violão em paz.</TicoDiz>}
      {pedidos.isError && <Aviso>{pedidos.error.message}</Aviso>}
      {token && pedidos.data?.itens.map((p) => <CartaoPedido key={p.id} pedido={p} token={token} />)}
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

/** Quem revisa procura a obra, marca as versões que perdem letra e partituras e diz por quê. O conteúdo não aparece aqui. */
function CartaoPedido({ pedido: p, token }: { pedido: PedidoRetirada; token: string }) {
  const [titulo, setTitulo] = useState(p.obra);
  const [busca, setBusca] = useState(p.obra);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [motivo, setMotivo] = useState('');
  const letras = useQuery({ queryKey: ['revisao', 'letras', busca, token], queryFn: () => api.procurarLetras(token, busca) });
  const decidir = useMutation({
    mutationFn: (versoes: string[]) => api.decidirRetirada(token, p.id, { versoes, motivo: motivo.trim() }), onSuccess: useAtualizar(),
  });
  const procurar = () => { setMarcadas([]); setBusca(titulo.trim()); };
  const semMotivo = motivo.trim().length < 3;
  return (
    <Cartao titulo={p.obra} acao={<Etiqueta tom="alerta">Pedido de retirada</Etiqueta>}>
      <Texto>{p.descricao}</Texto>
      <Texto suave>{`Autores: ${p.autores}`}</Texto>
      <Texto suave>{`${p.nome}, ${p.vinculo === 'titular' ? 'dono do direito' : 'representante'}. Responder para ${p.email}`}</Texto>
      <Rotulo>Procurar letras e partituras pelo título</Rotulo>
      <Campo accessibilityLabel="Procurar letras pelo título" value={titulo} onChangeText={setTitulo} onSubmitEditing={procurar} maxLength={160} />
      {titulo.trim() !== busca && titulo.trim().length >= 2 && <Acao titulo="Procurar" aoTocar={procurar} />}
      {letras.isPending && <ActivityIndicator color={cores.primaria} />}
      {letras.isError && <Aviso>{letras.error.message}</Aviso>}
      {letras.data?.itens.length === 0 && <Texto suave>Nada com esse título.</Texto>}
      {letras.data?.itens.map((l) => (
        <Declaracao key={l.versaoId} valor={marcadas.includes(l.versaoId)}
          aoMudar={(sim) => setMarcadas((m) => (sim ? [...m, l.versaoId] : m.filter((x) => x !== l.versaoId)))}>
          {`${l.titulo}, ${[l.versao, l.interprete].filter(Boolean).join(' de ')}. ${l.igreja} tem ${[l.letra && 'a letra', l.partituras > 0 && (l.partituras === 1 ? '1 partitura' : `${l.partituras} partituras`)].filter(Boolean).join(' e ')} e declarou: ${l.detalheOrigem}`}
        </Declaracao>
      ))}
      <Rotulo>Motivo da decisão (a igreja vê)</Rotulo>
      <Campo accessibilityLabel="Motivo da decisão" value={motivo} onChangeText={setMotivo} maxLength={300} placeholder="Pedido do autor, conferido em…" />
      {decidir.isError && <Aviso>{decidir.error.message}</Aviso>}
      <Botao titulo={marcadas.length === 1 ? 'Retirar de 1 versão' : `Retirar de ${marcadas.length} versões`} onPress={() => decidir.mutate(marcadas)}
        carregando={decidir.isPending} desabilitado={marcadas.length === 0 || semMotivo} />
      {marcadas.length === 0 && !semMotivo && <Acao titulo="Encerrar sem retirar nada" aoTocar={() => decidir.mutate([])} />}
    </Cartao>
  );
}
