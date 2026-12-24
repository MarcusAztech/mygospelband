import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { quandoFoi } from '../recados';
import { cores, espaco, fontes, raio } from '../tema';

/**
 * Pedidos de oração na página do ministério. Pode falar de saúde e fé: a tela diz quem vai ver antes de mandar,
 * nada vai em aviso do celular, e quem pediu apaga quando quiser.
 */
export function OracaoDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['oracao', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.pedidosOracao(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [soLideranca, setSoLideranca] = useState(false);
  const recarregar = () => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['oracao-para-mim'] }); };
  const pedirM = useMutation({
    mutationFn: () => api.pedirOracao(token, igrejaId, ministerioId, texto.trim(), soLideranca),
    onSuccess: () => { setTexto(''); setSoLideranca(false); setAberto(false); recarregar(); },
  });
  const orar = useMutation({ mutationFn: (id: string) => api.orei(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  const marcar = useMutation({ mutationFn: (v: { id: string; respondido: boolean }) => api.marcarPedidoOracao(token, igrejaId, ministerioId, v.id, v.respondido), onSuccess: recarregar });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarPedidoOracao(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  if (!q.data) return null;
  const { lideranca, itens } = q.data;
  const agora = new Date();

  return (
    <Cartao titulo={tr('🙏 Pedidos de oração')}>
      {itens.length === 0 && <Texto suave>{tr('Nenhum pedido nos últimos 30 dias.')}</Texto>}
      {itens.map((p) => (
        <View key={p.id} style={[estilos.item, p.respondidoEm && { opacity: 0.75 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' }}>
            <Text style={estilos.autor}>{p.meu ? tr('Você') : p.autor.nome.split(' ')[0]}</Text>
            <Text style={estilos.quando}>{quandoFoi(p.criadoEm, agora)}</Text>
            {p.soLideranca && <Etiqueta tom="neutro">{tr('Só a liderança')}</Etiqueta>}
            {p.respondidoEm && <Etiqueta tom="marca">{tr('Respondido 🙌')}</Etiqueta>}
          </View>
          <Texto>{p.texto}</Texto>
          <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pressable accessibilityRole="button" {...pressionado(p.eu)} disabled={orar.isPending} onPress={() => orar.mutate(p.id)}
              accessibilityLabel={p.eu ? tr('Desmarcar que orei') : tr('Marcar que orei')} style={[estilos.orei, p.eu && estilos.oreiAtivo]}>
              <Text style={estilos.oreiTexto}>{`🙏 ${p.eu ? tr('Orei') : tr('Vou orar')}${p.oraram ? ` · ${p.oraram}` : ''}`}</Text>
            </Pressable>
            {p.meu && (
              <Pressable accessibilityRole="button" disabled={marcar.isPending} onPress={() => marcar.mutate({ id: p.id, respondido: !p.respondidoEm })} style={estilos.acao}>
                <Text style={estilos.link}>{p.respondidoEm ? tr('Ainda esperando') : tr('Foi respondido')}</Text>
              </Pressable>
            )}
            {(p.meu || lideranca) && (
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar este pedido')} disabled={apagar.isPending} onPress={() => apagar.mutate(p.id)} style={estilos.acao}>
                <Text style={estilos.apagar}>{tr('Apagar')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}
      {!aberto && <Botao secundario titulo={tr('Pedir oração')} onPress={() => setAberto(true)} />}
      {aberto && (
        <View style={{ gap: espaco.p }}>
          <Campo value={texto} onChangeText={(t) => setTexto(t.slice(0, 500))} multiline accessibilityLabel={tr('Seu pedido de oração')}
            placeholder={tr('Pelo que você quer que a gente ore?')} />
          <Pressable accessibilityRole="checkbox" aria-checked={soLideranca} {...pressionado(soLideranca)} onPress={() => setSoLideranca(!soLideranca)} style={estilos.caixa}>
            <Text style={estilos.marca}>{soLideranca ? '☑' : '☐'}</Text>
            <Text style={estilos.texto}>{tr('Só a liderança vê')}</Text>
          </Pressable>
          <Texto suave>
            {soLideranca ? tr('Quem vai ver: você e a liderança.') : tr('Quem vai ver: as pessoas deste ministério e a liderança.')}
            {tr(' Não conte a saúde de outra pessoa sem ela saber. Você pode apagar quando quiser, e o pedido é apagado sozinho depois de 30 dias.')}
          </Texto>
          {pedirM.isError && <Texto>{pedirM.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo={tr('Pedir')} onPress={() => pedirM.mutate()} carregando={pedirM.isPending} desabilitado={texto.trim().length < 3} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Cancelar')} onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  autor: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 15 },
  quando: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 13 },
  texto: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15, flexShrink: 1 },
  orei: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.cartao },
  oreiAtivo: { backgroundColor: cores.primariaFundo },
  oreiTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  apagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
  caixa: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44 },
  marca: { fontSize: 22, color: cores.primaria },
});
