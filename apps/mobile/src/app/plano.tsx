import { tr } from '@/lib/idioma';
import { buscarPlano, limitesDoPlano, passaDoPlano, reais, type IdPlanoIgreja, type Plano } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { ModoDeTeste, useVoltaDoPagamento } from '@/lib/pagamento';
import { podeAssinar, situacaoEmFrase } from '@/lib/plano';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const naWeb = Platform.OS === 'web';

/** Plano da igreja: quanto usa, o que assina e a ida para a página de pagamento do Stripe. Contratar é só na web. */
export default function TelaPlano() {
  const params = useLocalSearchParams<{ igrejaId?: string; volta?: string }>();
  const router = useRouter();
  const { token, igreja, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const chave = ['assinatura', igrejaId];
  const pode = !!token && !!igrejaId && lider;
  const dados = useQuery({ queryKey: chave, queryFn: () => api.assinatura(token!, igrejaId!), enabled: pode });
  const conferir = useMutation({
    mutationFn: () => api.conferirAssinatura(token!, igrejaId!),
    onSuccess: (novo) => cliente.setQueryData(chave, novo),
  });
  const irPara = ({ url }: { url: string }) => window.location.assign(url);
  const assinar = useMutation({ mutationFn: (plano: IdPlanoIgreja) => api.assinarPlano(token!, igrejaId!, plano), onSuccess: irPara });
  const portal = useMutation({ mutationFn: (acao: 'gerenciar' | 'cancelar') => api.portalAssinatura(token!, igrejaId!, acao), onSuccess: irPara });

  useVoltaDoPagamento(pode && !!params.volta, conferir.mutate);

  const cabecalho = <Stack.Screen options={{ headerShown: true, title: tr('Plano e assinatura'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />;
  if (carregando) return <Tela>{cabecalho}<ActivityIndicator color={cores.primaria} /></Tela>;
  if (!token) {
    return (
      <Tela>
        {cabecalho}
        <Cartao>
          <Texto>{tr('Entre com a conta de quem lidera para ver o plano da igreja.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (!lider) return <Tela>{cabecalho}<TicoDiz>{tr('Plano é conversa da liderança. Você toca, eles pagam. Bom acordo.')}</TicoDiz></Tela>;
  if (dados.isPending) return <Tela>{cabecalho}<ActivityIndicator color={cores.primaria} /></Tela>;
  if (dados.isError) return <Tela>{cabecalho}<Cartao><Texto>{dados.error.message}</Texto><Botao secundario titulo={tr('Tentar de novo')} onPress={() => void dados.refetch()} /></Cartao></Tela>;

  const { ligada, teste, planos, uso, assinatura } = dados.data;
  const atual = assinatura && assinatura.situacao !== 'encerrada' ? buscarPlano(assinatura.plano) : undefined;

  if (!naWeb || !ligada) {
    return (
      <Tela>
        {cabecalho}
        <Cartao titulo={igreja?.nome}>
          <Texto>{atual ? tr('Plano {0}.', atual.nome) : tr('Nenhum plano ativo.')}</Texto>
          <Texto suave>{fraseDoUso(uso)}</Texto>
        </Cartao>
      </Tela>
    );
  }

  const situacao = assinatura && situacaoEmFrase(assinatura);
  const excesso = atual && passaDoPlano(atual, uso);
  const erro = assinar.error ?? portal.error ?? conferir.error;
  const saindo = assinar.isPending || portal.isPending;

  return (
    <Tela>
      {cabecalho}
      {teste && <ModoDeTeste />}
      {conferir.isPending && <Texto suave>{tr('Conferindo o pagamento…')}</Texto>}
      {erro && <Cartao><Texto>{erro.message}</Texto></Cartao>}

      <Cartao titulo={igreja?.nome}>
        {assinatura && situacao ? (
          <>
            <View style={estilos.linha}>
              <Texto forte>{tr('{0} · {1} por mês', buscarPlano(assinatura.plano)!.nome, reais(assinatura.centavos))}</Texto>
              <Etiqueta tom={situacao.tom}>{situacao.rotulo}</Etiqueta>
            </View>
            <Texto>{situacao.frase}</Texto>
          </>
        ) : <Texto>{tr('Nenhum plano ativo.')}</Texto>}
        <Texto suave>{fraseDoUso(uso)}</Texto>
        {excesso && <Texto>{tr('{0} Nada foi bloqueado.', excesso)}</Texto>}
        {assinatura?.situacao === 'processando' && <Botao secundario titulo={tr('Conferir de novo')} carregando={conferir.isPending} onPress={() => conferir.mutate()} />}
        {assinatura && assinatura.situacao !== 'processando' && (
          <Botao secundario={assinatura.situacao !== 'atrasada'} desabilitado={saindo}
            titulo={podeAssinar(assinatura) ? tr('Ver faturas') : assinatura.situacao === 'atrasada' ? tr('Resolver o pagamento') : tr('Trocar plano ou pagamento')}
            onPress={() => portal.mutate('gerenciar')} />
        )}
        {assinatura && !podeAssinar(assinatura) && assinatura.situacao !== 'processando' && !assinatura.cancelaNoFim && (
          <Botao secundario desabilitado={saindo} titulo={tr('Cancelar assinatura')} onPress={() => portal.mutate('cancelar')} />
        )}
      </Cartao>

      {planos.map((p) => (
        <CartaoPlano key={p.id} plano={p} excesso={passaDoPlano(p, uso)} atual={p.id === atual?.id}
          aoAssinar={podeAssinar(assinatura) && p.aberto ? () => assinar.mutate(p.id) : undefined}
          carregando={assinar.isPending && assinar.variables === p.id} desabilitado={saindo} />
      ))}
      <Texto suave>{tr('O pagamento abre na página do Stripe, que recebe o nome da igreja e o seu e-mail. O MyGospelBand não vê o cartão nem o CPF ou CNPJ. Dá para cancelar quando quiser, e o plano vale até o fim do mês pago.')}</Texto>
    </Tela>
  );
}

const fraseDoUso = (uso: { pessoas: number; ministerios: number }) =>
  tr('Hoje a igreja tem {0} {1} e {2} {3}.', uso.pessoas, uso.pessoas === 1 ? tr('pessoa') : tr('pessoas'), uso.ministerios, uso.ministerios === 1 ? tr('ministério') : tr('ministérios'));

function CartaoPlano({ plano, excesso, atual, aoAssinar, carregando, desabilitado }: {
  plano: Plano; excesso: string | null; atual: boolean; aoAssinar?: () => void; carregando: boolean; desabilitado: boolean;
}) {
  return (
    <Cartao titulo={plano.nome} acao={atual ? <Etiqueta tom="marca">{tr('Seu plano')}</Etiqueta> : !plano.aberto ? <Etiqueta>{tr('Em breve')}</Etiqueta> : undefined}>
      <Text style={estilos.preco}>{reais(plano.centavos)}<Text style={estilos.porMes}>{' '}{tr('por mês')}</Text></Text>
      <Texto>{limitesDoPlano(plano)}</Texto>
      {aoAssinar && excesso && <Texto suave>{tr('{0} Dá para assinar assim mesmo.', excesso)}</Texto>}
      {aoAssinar && <Botao titulo={tr('Assinar o {0}', plano.nome)} carregando={carregando} desabilitado={desabilitado} onPress={aoAssinar} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  preco: { fontFamily: fontes.tituloForte, fontSize: 24, color: cores.texto },
  porMes: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
});
