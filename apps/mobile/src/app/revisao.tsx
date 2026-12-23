import type { AvisosDeAulas, FilaRevisao, PedidoRetirada, QualidadeNotas } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Acao, Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { Declaracao } from '@/lib/musicas/comunidade';
import { DenunciaDaRede } from '@/lib/rede/revisao';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Denúncias da rede de músicos, avisos de erro nas aulas, avisos de problema do banco "Da comunidade" e pedidos de retirada de letra ou partitura. */
export default function Revisao() {
  const { token } = useSessao();
  const fila = useQuery({ queryKey: ['revisao', token], queryFn: () => api.revisao(token!), enabled: !!token, retry: false });
  const pedidos = useQuery({ queryKey: ['revisao', 'pedidos', token], queryFn: () => api.pedidosRetirada(token!), enabled: !!token && fila.isSuccess });
  const aulas = useQuery({ queryKey: ['revisao', 'aulas', token], queryFn: () => api.avisosDeAulas(token!), enabled: !!token && fila.isSuccess });
  const rede = useQuery({ queryKey: ['revisao', 'rede', token], queryFn: () => api.denunciasDaRede(token!), enabled: !!token && fila.isSuccess });
  const vazia = rede.data?.itens.length === 0 && fila.data?.denuncias.length === 0 && aulas.data?.itens.length === 0 && pedidos.data?.itens.length === 0;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Avisos e pedidos', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {!!token && fila.isPending && <ActivityIndicator color={cores.primaria} />}
      {(!token || fila.isError) && <Cartao><Texto>{fila.error?.message ?? 'Entre com a conta de revisor.'}</Texto></Cartao>}
      {token && fila.isSuccess && <CartaoQualidade token={token} />}
      {vazia && <TicoDiz>Nenhum aviso nem pedido. Pode afinar o violão em paz.</TicoDiz>}
      {pedidos.isError && <Aviso>{pedidos.error.message}</Aviso>}
      {aulas.isError && <Aviso>{`Não consegui ver os avisos de aulas. ${aulas.error.message}`}</Aviso>}
      {rede.isError && <Aviso>{`Não consegui ver as denúncias da rede. ${rede.error.message}`}</Aviso>}
      {token && rede.data?.itens.map((d) => <DenunciaDaRede key={d.id} denuncia={d} token={token} />)}
      {token && aulas.data?.itens.map((a) => <CartaoAula key={a.id} aviso={a} token={token} />)}
      {token && pedidos.data?.itens.map((p) => <CartaoPedido key={p.id} pedido={p} token={token} />)}
      {token && fila.data?.denuncias.map((d) => <CartaoAviso key={d.id} aviso={d} token={token} />)}
    </Tela>
  );
}

const ENTRADAS = { midi: 'cabo MIDI', microfone: 'microfone', tela: 'tela' } as const;
/** Acima disto o ouvido do app precisa de ajuste. */
const META_CONTESTADAS = 5;
const porcento = (parte: number, total: number) => Math.round((parte / total) * 1000) / 10;

/** Quantas notas do app foram contestadas, e onde. Não diz de quem são. */
function CartaoQualidade({ token }: { token: string }) {
  const q = useQuery({ queryKey: ['revisao', 'qualidade-notas', token], queryFn: () => api.qualidadeNotas(token) });
  if (q.isError) return <Aviso>{`Não consegui ver as notas contestadas. ${q.error.message}`}</Aviso>;
  if (!q.data) return null;
  const { total, contestadas, itens } = q.data;
  const taxa = total ? porcento(contestadas, total) : 0;
  return (
    <Cartao titulo="Notas contestadas" acao={total ? <Etiqueta tom={taxa > META_CONTESTADAS ? 'alerta' : 'marca'}>{`${String(taxa).replace('.', ',')}%`}</Etiqueta> : undefined}>
      <Texto>{total ? `${contestadas} de ${total} nos últimos 90 dias. A meta é ficar abaixo de ${META_CONTESTADAS}%.` : 'Nenhuma nota nos últimos 90 dias.'}</Texto>
      {itens.filter((i) => i.contestadas > 0).slice(0, 5).map((i) => (
        <Texto suave key={`${i.tipo}-${i.entrada}-${i.confianca}`}>{`${TIPOS[i.tipo]}, ${ENTRADAS[i.entrada]}, confiança ${i.confianca === 'media' ? 'média' : i.confianca}: ${i.contestadas} de ${i.total}`}</Texto>
      ))}
    </Cartao>
  );
}

const TIPOS: Record<QualidadeNotas['itens'][number]['tipo'], string> = {
  notas: 'Notas no teclado', acorde: 'Acorde no teclado', progressao: 'Troca de acordes no teclado', ritmo: 'Ritmo', cantar: 'Canto', afinar: 'Afinação',
  cordas: 'Notas no braço', cifras: 'Acordes no braço', batida: 'Batida', levada: 'Levada', musica: 'Música inteira', 'musica-canto': 'Música inteira no canto',
  acompanhar: 'Acorde no tempo',
};

function useAtualizar() {
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: ['revisao'] });
}

/** O conteúdo das aulas fica no código: aqui se lê, se responde e se fecha o aviso. */
function CartaoAula({ aviso: a, token }: { aviso: AvisosDeAulas['itens'][number]; token: string }) {
  const router = useRouter();
  const [resposta, setResposta] = useState('');
  const resolver = useMutation({ mutationFn: () => api.resolverAvisoDaAula(token, a.id, resposta.trim()), onSuccess: useAtualizar() });
  return (
    <Cartao titulo={a.aula} acao={<Etiqueta tom="alerta">Erro na aula</Etiqueta>}>
      <Texto suave>{a.trilha}</Texto>
      <Texto>{a.texto}</Texto>
      <Acao titulo="Abrir a aula" aoTocar={() => router.push(`/aula/${a.aulaId}`)} />
      <Campo accessibilityLabel={`Resposta ao aviso da aula ${a.aula}`} value={resposta} onChangeText={setResposta} maxLength={300}
        placeholder="Resposta para quem avisou (opcional)" />
      {resolver.isError && <Aviso>{resolver.error.message}</Aviso>}
      <Botao titulo="Marcar como resolvido" onPress={() => resolver.mutate()} carregando={resolver.isPending} />
    </Cartao>
  );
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
