import { tr } from '@/lib/idioma';
import type { Instrumento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { linkDoConvite, mensagemDoChamado } from '../convite';
import { pressionado } from '../acessivel';
import { api, API_URL } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from './cores';
import { cores, espaco, fontes, raio } from '../tema';

const nomes = (is: string[]) => is.map((i) => FUNCAO_DO_INSTRUMENTO[i as Instrumento]).join(', ');

/**
 * Na página do ministério, para quem ainda não faz parte: pedir para entrar (ou ver o pedido que está com a liderança).
 * jaToco: para quem já participa, pedir para tocar também outro instrumento (só aparecem os que ainda não toca aqui).
 */
export function PedirParaEntrar({ ministerioId, nome, igrejaId, token, abrir = false, jaToco }: {
  ministerioId: string; nome: string; igrejaId: string; token: string; abrir?: boolean; jaToco?: string[];
}) {
  const cliente = useQueryClient();
  const chave = ['pedidos-ministerio', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.pedidosMinisterio(token, igrejaId) });
  const [aberto, setAberto] = useState(abrir);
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
        <Texto>{tr('Seu pedido{0} está com a liderança. Você recebe um aviso quando decidirem.', meu.instrumentos.length ? ` (${nomes(meu.instrumentos)})` : '')}</Texto>
        <Botao secundario titulo={tr('Desistir do pedido')} onPress={() => desistir.mutate()} carregando={desistir.isPending} />
      </View>
    );
  }
  const opcoes = INSTRUMENTOS.filter((i) => !jaToco?.includes(i));
  if (jaToco && opcoes.length === 0) return null;
  if (!aberto) return <Botao secundario titulo={jaToco ? tr('Quero tocar outro instrumento aqui') : tr('Quero entrar no {0}', nome)} onPress={() => setAberto(true)} />;
  const trocar = (i: Instrumento) => setEscolhidos(escolhidos.includes(i) ? escolhidos.filter((x) => x !== i) : [...escolhidos, i]);
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>{jaToco ? tr('O que mais você quer tocar aqui?') : tr('O que você toca?')}</Texto>
      <View style={estilos.chips}>
        {opcoes.map((i) => (
          <Pressable key={i} accessibilityRole="button" {...pressionado(escolhidos.includes(i))} onPress={() => trocar(i)}
            style={[estilos.chip, escolhidos.includes(i) && estilos.chipLigado]}>
            <Text style={[estilos.chipTexto, escolhidos.includes(i) && { color: cores.primariaTexto }]}>{tr(FUNCAO_DO_INSTRUMENTO[i])}</Text>
          </Pressable>
        ))}
      </View>
      <Campo value={recado} onChangeText={setRecado} maxLength={500} multiline accessibilityLabel={tr('Recado para a liderança')}
        placeholder={tr('Um recado para a liderança (opcional): há quanto tempo toca, disponibilidade…')} />
      {enviar.isError && <Texto>{enviar.error.message}</Texto>}
      <View style={estilos.linha}>
        <Botao titulo={tr('Enviar pedido')} onPress={() => enviar.mutate()} carregando={enviar.isPending} desabilitado={!!jaToco && escolhidos.length === 0} />
        <Botao secundario titulo={tr('Fechar')} onPress={() => setAberto(false)} />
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
    <Cartao titulo={tr('Querem entrar')} acao={<Etiqueta tom="ambar">{String(itens.length)}</Etiqueta>}>
      {itens.map((p) => (
        <View key={p.id} style={estilos.pedido}>
          <View style={estilos.linha}>
            <Avatar nome={p.pessoa.nome} pixel={p.pessoa.avatar} tamanho={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Texto forte>{`${p.pessoa.nome} → ${p.ministerio}`}</Texto>
              {p.instrumentos.length > 0 && <Texto suave>{p.jaParticipa ? tr('Já participa e quer tocar também: {0}', nomes(p.instrumentos)) : nomes(p.instrumentos)}</Texto>}
            </View>
          </View>
          {p.recado && <Texto>{`“${p.recado}”`}</Texto>}
          <View style={estilos.linha}>
            <Botao titulo={tr('Aceitar')} onPress={() => decidir.mutate({ id: p.id, aceitar: true })} carregando={decidir.isPending && decidir.variables?.id === p.id && decidir.variables.aceitar} />
            <Botao secundario titulo={tr('Recusar')} onPress={() => decidir.mutate({ id: p.id, aceitar: false })} />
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

/** Para a liderança, na página do ministério: gera um link que traz gente direto para o pedido de entrar. */
export function ChamarGente({ ministerioId, nome, igrejaId, igrejaNome, token }: {
  ministerioId: string; nome: string; igrejaId: string; igrejaNome: string; token: string;
}) {
  const [copiado, setCopiado] = useState(false);
  const convite = useMutation({ mutationFn: () => api.criarConvite(token, igrejaId) });
  const base = API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const link = convite.data ? linkDoConvite(base, convite.data.codigo, ministerioId) : null;
  const mensagem = convite.data && link ? mensagemDoChamado(igrejaNome, nome, link, convite.data.expiraEm) : null;
  const copiar = async () => {
    if (!link) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(mensagem ?? link).catch(() => undefined);
      setCopiado(true);
    } else {
      await Share.share({ message: mensagem ?? link }).catch(() => undefined);
    }
  };
  if (!convite.data) {
    return (
      <View style={{ gap: espaco.p }}>
        {convite.isError && <Texto>{convite.error.message}</Texto>}
        <Botao secundario titulo={tr('📣 Chamar gente para o {0}', nome)} onPress={() => convite.mutate()} carregando={convite.isPending} />
      </View>
    );
  }
  return (
    <View style={{ gap: espaco.p }}>
      <Texto suave>{tr('Quem tocar no link entra na igreja (se ainda não for) e já cai no pedido para entrar. Vale por 7 dias.')}</Texto>
      <View style={estilos.linha}>
        <Botao titulo={tr('Mandar no WhatsApp')} onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(mensagem!)}`)} />
        <Botao secundario titulo={copiado ? tr('Copiado ✓') : Platform.OS === 'web' ? tr('Copiar a mensagem') : tr('Compartilhar')} onPress={() => void copiar()} />
      </View>
    </View>
  );
}

/** Sair do ministério, em dois toques (sem caixa de diálogo). As escalas já marcadas continuam; a liderança é avisada. */
export function SairDoMinisterio({ ministerioId, nome, igrejaId, token, aoSair }: {
  ministerioId: string; nome: string; igrejaId: string; token: string; aoSair: () => void;
}) {
  const [certeza, setCerteza] = useState(false);
  const sair = useMutation({ mutationFn: () => api.sairDoMinisterio(token, igrejaId, ministerioId), onSuccess: aoSair });
  if (!certeza) return <Botao secundario titulo={tr('Sair do {0}', nome)} onPress={() => setCerteza(true)} />;
  return (
    <View style={{ gap: espaco.p }}>
      <Texto>{tr('Você deixa de participar do {0}. As escalas que já estão marcadas continuam: se não puder ir, recuse ou peça troca. A liderança recebe um aviso.', nome)}</Texto>
      {sair.isError && <Texto>{sair.error.message}</Texto>}
      <Botao titulo={tr('Sim, sair')} onPress={() => sair.mutate()} carregando={sair.isPending} />
      <Botao secundario titulo={tr('Ficar')} onPress={() => setCerteza(false)} />
    </View>
  );
}
