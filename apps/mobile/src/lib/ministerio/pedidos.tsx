import type { Instrumento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from './cores';
import { cores, espaco, fontes, raio } from '../tema';

const nomes = (is: string[]) => is.map((i) => FUNCAO_DO_INSTRUMENTO[i as Instrumento]).join(', ');

/** Na página do ministério, para quem ainda não faz parte: pedir para entrar (ou ver o pedido que está com a liderança). */
export function PedirParaEntrar({ ministerioId, nome, igrejaId, token }: { ministerioId: string; nome: string; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['pedidos-ministerio', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.pedidosMinisterio(token, igrejaId) });
  const [aberto, setAberto] = useState(false);
  const [escolhidos, setEscolhidos] = useState<Instrumento[]>([]);
  const [recado, setRecado] = useState('');
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chave });
  const enviar = useMutation({ mutationFn: () => api.pedirMinisterio(token, igrejaId, ministerioId, escolhidos, recado.trim()), onSuccess: () => { setAberto(false); recarregar(); } });
  const desistir = useMutation({ mutationFn: () => api.desistirMinisterio(token, igrejaId, ministerioId), onSuccess: recarregar });
  const meu = q.data?.itens.find((p) => p.meu && p.ministerioId === ministerioId && p.estado === 'pendente');
  if (!q.data) return null;
  if (meu) {
    return (
      <View style={{ gap: espaco.p }}>
        <Texto>{`Seu pedido${meu.instrumentos.length ? ` (${nomes(meu.instrumentos)})` : ''} está com a liderança. Você recebe um aviso quando decidirem.`}</Texto>
        <Botao secundario titulo="Desistir do pedido" onPress={() => desistir.mutate()} carregando={desistir.isPending} />
      </View>
    );
  }
  if (!aberto) return <Botao secundario titulo={`Quero entrar no ${nome}`} onPress={() => setAberto(true)} />;
  const trocar = (i: Instrumento) => setEscolhidos(escolhidos.includes(i) ? escolhidos.filter((x) => x !== i) : [...escolhidos, i]);
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>O que você toca?</Texto>
      <View style={estilos.chips}>
        {INSTRUMENTOS.map((i) => (
          <Pressable key={i} accessibilityRole="button" {...pressionado(escolhidos.includes(i))} onPress={() => trocar(i)}
            style={[estilos.chip, escolhidos.includes(i) && estilos.chipLigado]}>
            <Text style={[estilos.chipTexto, escolhidos.includes(i) && { color: cores.primariaTexto }]}>{FUNCAO_DO_INSTRUMENTO[i]}</Text>
          </Pressable>
        ))}
      </View>
      <Campo value={recado} onChangeText={setRecado} maxLength={500} multiline accessibilityLabel="Recado para a liderança"
        placeholder="Um recado para a liderança (opcional): há quanto tempo toca, disponibilidade…" />
      {enviar.isError && <Texto>{enviar.error.message}</Texto>}
      <View style={estilos.linha}>
        <Botao titulo="Enviar pedido" onPress={() => enviar.mutate()} carregando={enviar.isPending} />
        <Botao secundario titulo="Fechar" onPress={() => setAberto(false)} />
      </View>
    </View>
  );
}

/** Na aba Ministério, para a liderança: pedidos pendentes para entrar, com aceitar e recusar. */
export function PedidosParaEntrar({ igrejaId, token }: { igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['pedidos-ministerio', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.pedidosMinisterio(token, igrejaId) });
  const decidir = useMutation({
    mutationFn: (v: { id: string; aceitar: boolean }) => api.decidirPedido(token, igrejaId, v.id, v.aceitar),
    onSuccess: () => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] }); },
  });
  const itens = (q.data?.itens ?? []).filter((p) => p.estado === 'pendente' && !p.meu);
  if (!itens.length) return null;
  return (
    <Cartao titulo="Querem entrar" acao={<Etiqueta tom="ambar">{String(itens.length)}</Etiqueta>}>
      {itens.map((p) => (
        <View key={p.id} style={estilos.pedido}>
          <View style={estilos.linha}>
            <Avatar nome={p.pessoa.nome} pixel={p.pessoa.avatar} tamanho={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Texto forte>{`${p.pessoa.nome} → ${p.ministerio}`}</Texto>
              {p.instrumentos.length > 0 && <Texto suave>{nomes(p.instrumentos)}</Texto>}
            </View>
          </View>
          {p.recado && <Texto>{`“${p.recado}”`}</Texto>}
          <View style={estilos.linha}>
            <Botao titulo="Aceitar" onPress={() => decidir.mutate({ id: p.id, aceitar: true })} carregando={decidir.isPending && decidir.variables?.id === p.id && decidir.variables.aceitar} />
            <Botao secundario titulo="Recusar" onPress={() => decidir.mutate({ id: p.id, aceitar: false })} />
          </View>
        </View>
      ))}
      {decidir.isError && <Texto>{decidir.error.message}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.p, alignItems: 'center', flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula ?? 999, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  chipLigado: { borderColor: cores.primaria, backgroundColor: cores.primariaClara },
  chipTexto: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.texto },
  pedido: { gap: espaco.p, paddingVertical: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.campoBorda },
});
