import { tr } from '@/lib/idioma';
import { centavosDoTexto, reais, type CompraMinisterio, type EstadoCompra, type MudarCompra } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, baixarTexto } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';

const ROTULO: Record<EstadoCompra, string> = { pedido: tr('Esperando'), aprovado: tr('Aprovado'), comprado: tr('Comprado'), recusado: tr('Agora não') };
const TOM: Record<EstadoCompra, 'marca' | 'ambar' | 'neutro' | 'alerta'> = { pedido: 'ambar', aprovado: 'marca', comprado: 'neutro', recusado: 'neutro' };

/** Lista de compras do ministério: quem é do ministério pede; a liderança aprova, recusa e marca como comprado. */
export function ComprasDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['compras', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.compras(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [verFeitos, setVerFeitos] = useState(false);
  const [item, setItem] = useState('');
  const [qtd, setQtd] = useState('1');
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chave });
  const centavos = centavosDoTexto(valor);
  const valorRuim = valor.trim() !== '' && centavos === null;
  const pedirCompra = useMutation({
    mutationFn: () => api.pedirCompra(token, igrejaId, ministerioId, {
      item: item.trim(), quantidade: Math.max(1, Math.min(999, Number(qtd) || 1)), valorCentavos: centavos, motivo: motivo.trim() || null,
    }),
    onSuccess: () => { setItem(''); setQtd('1'); setValor(''); setMotivo(''); setAberto(false); recarregar(); },
  });
  if (!q.data) return null;
  const { lideranca, esperando, aprovadoCentavos, compradoNoMesCentavos, itens } = q.data;
  const abertos = itens.filter((c) => c.estado === 'pedido' || c.estado === 'aprovado');
  const feitos = itens.filter((c) => c.estado === 'comprado' || c.estado === 'recusado');
  const totais = [aprovadoCentavos > 0 && tr('Aprovado: {0}', reais(aprovadoCentavos)), compradoNoMesCentavos > 0 && tr('Comprado no mês: {0}', reais(compradoNoMesCentavos))].filter(Boolean).join(' · ');

  return (
    <Cartao titulo={tr('🛒 Lista de compras')} acao={esperando > 0 ? <Etiqueta tom="ambar">{tr('{0} esperando', esperando)}</Etiqueta> : undefined}>
      {itens.length === 0 && <Texto suave>{lideranca
        ? tr('Anote o que o ministério precisa comprar. Quem é do ministério também pede aqui, e você aprova.')
        : tr('Faltou corda, pilha ou cabo? Peça aqui e a liderança fica sabendo.')}</Texto>}
      {totais !== '' && <Text style={estilos.suave}>{totais}</Text>}
      {abertos.map((c) => <Item key={c.id} c={c} lideranca={lideranca} igrejaId={igrejaId} ministerioId={ministerioId} token={token} aoMudar={recarregar} />)}
      {feitos.length > 0 && (
        <Pressable accessibilityRole="button" aria-expanded={verFeitos} onPress={() => setVerFeitos(!verFeitos)} style={estilos.acao}>
          <Text style={estilos.link}>{verFeitos ? tr('Esconder os já resolvidos') : tr('Ver os já resolvidos ({0})', feitos.length)}</Text>
        </Pressable>
      )}
      {verFeitos && feitos.map((c) => <Item key={c.id} c={c} lideranca={lideranca} igrejaId={igrejaId} ministerioId={ministerioId} token={token} aoMudar={recarregar} />)}
      {Platform.OS === 'web' && itens.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => void baixarPlanilha(token, igrejaId, ministerioId)} style={estilos.acao}>
          <Text style={estilos.link}>{tr('📥 Baixar a lista em planilha (Excel)')}</Text>
        </Pressable>
      )}
      {!aberto && <Botao secundario titulo={lideranca ? tr('Anotar uma compra') : tr('Pedir uma compra')} onPress={() => setAberto(true)} />}
      {aberto && (
        <View style={{ gap: espaco.p }}>
          <View style={{ flexDirection: 'row', gap: espaco.p, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Campo value={item} onChangeText={(t) => setItem(t.slice(0, 80))} accessibilityLabel={tr('O que comprar')} placeholder={tr('Ex.: Encordoamento 010')} /></View>
            <View style={{ width: 76 }}><Campo value={qtd} onChangeText={(t) => setQtd(t.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel={tr('Quantidade')} /></View>
          </View>
          <Campo value={valor} onChangeText={(t) => setValor(t.slice(0, 14))} keyboardType="decimal-pad" accessibilityLabel={tr('Valor estimado em reais (opcional)')} placeholder={tr('Quanto custa, mais ou menos? (opcional)')} />
          {valorRuim && <Texto>{tr('Escreva só o valor, por exemplo 45,90.')}</Texto>}
          <Campo value={motivo} onChangeText={(t) => setMotivo(t.slice(0, 200))} accessibilityLabel={tr('Para que serve ou onde comprar (opcional)')} placeholder={tr('Para quê, ou onde comprar? (opcional)')} />
          {pedirCompra.isError && <Texto>{pedirCompra.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo={lideranca ? tr('Anotar') : tr('Pedir')} onPress={() => pedirCompra.mutate()} carregando={pedirCompra.isPending} desabilitado={item.trim().length < 2 || valorRuim} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Fechar')} onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

/** Só no navegador: baixa a lista de compras numa planilha que abre no Excel. */
async function baixarPlanilha(token: string, igrejaId: string, ministerioId: string) {
  const csv = await baixarTexto(token, `/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/compras/planilha`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'compras.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function Item({ c, lideranca, igrejaId, ministerioId, token, aoMudar }: {
  c: CompraMinisterio; lideranca: boolean; igrejaId: string; ministerioId: string; token: string; aoMudar: () => void;
}) {
  const mudar = useMutation({ mutationFn: (corpo: MudarCompra) => api.mudarCompra(token, igrejaId, ministerioId, c.id, corpo), onSuccess: aoMudar });
  const apagar = useMutation({ mutationFn: () => api.apagarCompra(token, igrejaId, ministerioId, c.id), onSuccess: aoMudar });
  const ocupado = mudar.isPending || apagar.isPending;
  const quem = [c.pedidoPor && tr('Pedido por {0}', c.pedidoPor), c.decididoPor && c.estado !== 'pedido' && `${ROTULO[c.estado]}${tr(' por {0}', c.decididoPor)}`,
    c.compradoEm && tr('em {0}/{1}', c.compradoEm.slice(8, 10), c.compradoEm.slice(5, 7))].filter(Boolean).join(' · ');
  const acoes: { rotulo: string; estado: EstadoCompra }[] = !lideranca ? [] : c.estado === 'pedido'
    ? [{ rotulo: tr('Aprovar'), estado: 'aprovado' }, { rotulo: tr('Já comprei'), estado: 'comprado' }, { rotulo: tr('Agora não'), estado: 'recusado' }]
    : c.estado === 'aprovado' ? [{ rotulo: tr('Comprado'), estado: 'comprado' }, { rotulo: tr('Agora não'), estado: 'recusado' }]
      : [{ rotulo: tr('Voltar para a lista'), estado: 'pedido' }];
  return (
    <View style={[estilos.item, (c.estado === 'comprado' || c.estado === 'recusado') && { opacity: 0.75 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' }}>
        <Text style={estilos.nome}>{c.quantidade > 1 ? `${c.quantidade}× ${c.item}` : c.item}</Text>
        <Etiqueta tom={TOM[c.estado]}>{ROTULO[c.estado]}</Etiqueta>
        {c.valorCentavos !== null && <Text style={estilos.valor}>{reais(c.valorCentavos)}</Text>}
      </View>
      {c.motivo && <Text style={estilos.suave}>{c.motivo}</Text>}
      {quem !== '' && <Text style={estilos.suave}>{quem}</Text>}
      <View style={{ flexDirection: 'row', gap: espaco.m, flexWrap: 'wrap', alignItems: 'center' }}>
        {acoes.map((a) => (
          <Pressable key={a.estado} accessibilityRole="button" accessibilityLabel={`${a.rotulo}: ${c.item}`} disabled={ocupado} onPress={() => mudar.mutate({ estado: a.estado })} style={estilos.acao}>
            <Text style={a.estado === 'recusado' ? estilos.alerta : estilos.link}>{a.rotulo}</Text>
          </Pressable>
        ))}
        {(lideranca || (c.meu && c.estado === 'pedido')) && (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar {0}', c.item)} disabled={ocupado} onPress={() => apagar.mutate()} style={estilos.acao}>
            <Text style={estilos.alerta}>{tr('Apagar')}</Text>
          </Pressable>
        )}
      </View>
      {(mudar.isError || apagar.isError) && <Texto>{(mudar.error ?? apagar.error)!.message}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  nome: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 16, flexShrink: 1 },
  valor: { fontFamily: fontes.textoForte, color: cores.texto, fontSize: 14 },
  suave: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 14 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  alerta: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
});
