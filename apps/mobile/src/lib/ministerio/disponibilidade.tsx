import { tr } from '@/lib/idioma';
import { nomeDoMes, type PedidoDisponibilidade } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { API_URL, api } from '../api';
import { Avatar } from '../avatar';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { diaEMes, lembreteDoGrupo } from '../disponibilidade';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { cores, espaco, fontes } from '../tema';

export const chavePedidos = (igrejaId: string) => ['disponibilidade', igrejaId];

export function usePedidos(token: string | null, igrejaId: string | null) {
  return useQuery({
    queryKey: chavePedidos(igrejaId ?? ''), queryFn: () => api.pedidosDisponibilidade(token!, igrejaId!), enabled: !!token && !!igrejaId,
  });
}

export function useResponder(token: string, igrejaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (pedidoId: string) => api.responderDisponibilidade(token, igrejaId, pedidoId),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chavePedidos(igrejaId) }),
  });
}

const linkDaTela = (p: PedidoDisponibilidade, igrejaId: string) => {
  const base = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/indisponibilidade?mes=${p.mes}&igrejaId=${igrejaId}`;
};

/** Quem respondeu e quem falta, para a liderança. */
export function Acompanhamento({ p, igrejaId }: { p: PedidoDisponibilidade; igrejaId: string }) {
  const a = p.acompanhamento;
  if (!a) return null;
  const total = a.responderam.length + a.faltam.length;
  return (
    <View style={{ gap: espaco.p }}>
      <View style={estilos.barra}><View style={[estilos.cheio, { width: `${total ? (100 * a.responderam.length) / total : 0}%` }]} /></View>
      <Texto>{tr('{0} de {1} já marcaram. Prazo: {2}.', a.responderam.length, total, diaEMes(p.prazo))}</Texto>
      {a.faltam.length > 0 && (
        <>
          <Text style={estilos.rotulo}>{tr('Faltam')}</Text>
          <View style={estilos.pessoas}>
            {a.faltam.map((m) => (
              <View key={m.membroId} style={estilos.pessoa}>
                <Avatar nome={m.nome} pixel={m.avatar} tamanho={32} />
                <Text style={estilos.nome} numberOfLines={1}>{m.nome.split(' ')[0]}</Text>
              </View>
            ))}
          </View>
          <Botao secundario titulo={tr('Lembrar no grupo do WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(
            lembreteDoGrupo(p.mes, p.prazo, a.faltam.map((m) => m.nome), linkDaTela(p, igrejaId))))} />
        </>
      )}
    </View>
  );
}

/** Na tela Hoje: para o membro, o pedido que falta responder; para a liderança, quanto já respondeu. */
export function PedidoNoHoje({ token, igrejaId, lider }: { token: string; igrejaId: string; lider: boolean }) {
  const router = useRouter();
  const pedidos = usePedidos(token, igrejaId);
  const responder = useResponder(token, igrejaId);
  const abertos = (pedidos.data?.itens ?? []).filter((p) => new Date(p.prazo).getTime() > Date.now() - 86_400_000);
  const meus = abertos.filter((p) => !p.respondi);
  const mostrar = lider ? abertos : meus;
  if (mostrar.length === 0) return null;
  return (
    <>
      {mostrar.map((p) => (
        <Cartao key={p.id} titulo={tr('Disponibilidade de {0}', nomeDoMes(p.mes))}
          acao={!p.respondi ? <Etiqueta tom="ambar">{tr('até {0}', diaEMes(p.prazo))}</Etiqueta> : <Etiqueta tom="marca">{tr('marcado')}</Etiqueta>}>
          {lider && <Acompanhamento p={p} igrejaId={igrejaId} />}
          {!p.respondi && (
            <View style={{ gap: espaco.p }}>
              {!lider && <Texto>{tr('A liderança vai montar a escala de {0}. Marque até {1} os dias em que você não pode tocar.', nomeDoMes(p.mes), diaEMes(p.prazo))}</Texto>}
              <Botao titulo={tr('Marcar meus dias')} onPress={() => router.push({ pathname: '/indisponibilidade', params: { igrejaId, mes: p.mes } })} />
              <Botao secundario titulo={tr('Posso em todos de {0}', nomeDoMes(p.mes))} onPress={() => responder.mutate(p.id)} carregando={responder.isPending} />
              {responder.isError && <Texto>{responder.error.message}</Texto>}
            </View>
          )}
        </Cartao>
      ))}
    </>
  );
}

const estilos = StyleSheet.create({
  barra: { height: 10, borderRadius: 5, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  cheio: { height: 10, borderRadius: 5, backgroundColor: cores.certo },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  pessoas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pessoa: { alignItems: 'center', width: 56, gap: 2 },
  nome: { fontFamily: fontes.texto, fontSize: 12, color: cores.texto, maxWidth: 56 },
});
