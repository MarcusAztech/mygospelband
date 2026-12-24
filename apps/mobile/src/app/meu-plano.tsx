import { tr } from '@/lib/idioma';
import { reais } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { ModoDeTeste, useVoltaDoPagamento } from '@/lib/pagamento';
import { podeAssinar, situacaoEmFrase } from '@/lib/plano';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Plano Individual, de quem estuda por conta própria. Contratar é só na web: no nativo, nem preço nem link (regra das lojas). */
export default function TelaMeuPlano() {
  const { volta } = useLocalSearchParams<{ volta?: string }>();
  const router = useRouter();
  const { token, carregando } = useSessao();
  const cliente = useQueryClient();
  const chave = ['meu-plano', token];
  const dados = useQuery({ queryKey: chave, queryFn: () => api.meuPlano(token!), enabled: !!token });
  const conferir = useMutation({ mutationFn: () => api.conferirMeuPlano(token!), onSuccess: (novo) => cliente.setQueryData(chave, novo) });
  const irPara = ({ url }: { url: string }) => window.location.assign(url);
  const assinar = useMutation({ mutationFn: () => api.assinarIndividual(token!), onSuccess: irPara });
  const portal = useMutation({ mutationFn: (acao: 'gerenciar' | 'cancelar') => api.meuPortal(token!, acao), onSuccess: irPara });
  useVoltaDoPagamento(!!token && !!volta, conferir.mutate);

  const cabecalho = <Stack.Screen options={{ headerShown: true, title: tr('Meu plano'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />;
  if (carregando || (token && dados.isPending)) return <Tela>{cabecalho}<ActivityIndicator color={cores.primaria} /></Tela>;
  if (!token) {
    return (
      <Tela>
        {cabecalho}
        <Cartao>
          <Texto>{tr('Entre para ver o seu plano.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (!dados.data) return <Tela>{cabecalho}<Cartao><Texto>{dados.error!.message}</Texto><Botao secundario titulo={tr('Tentar de novo')} onPress={() => void dados.refetch()} /></Cartao></Tela>;

  const { ligada, teste, plano, igrejaQueCobre, assinatura } = dados.data;
  const livre = podeAssinar(assinatura);
  if (Platform.OS !== 'web' || !ligada) {
    return (
      <Tela>
        {cabecalho}
        <Cartao><Texto>{igrejaQueCobre ? tr('Você usa o plano da {0}.', igrejaQueCobre) : livre ? tr('Nenhum plano ativo.') : tr('Plano {0}.', plano.nome)}</Texto></Cartao>
      </Tela>
    );
  }

  const situacao = assinatura && situacaoEmFrase(assinatura);
  const erro = assinar.error ?? portal.error ?? conferir.error;
  const saindo = assinar.isPending || portal.isPending;
  const processando = assinatura?.situacao === 'processando';
  return (
    <Tela>
      {cabecalho}
      {teste && <ModoDeTeste />}
      {conferir.isPending && <Texto suave>{tr('Conferindo o pagamento…')}</Texto>}
      {erro && <Cartao><Texto>{erro.message}</Texto></Cartao>}
      {igrejaQueCobre && (
        <TicoDiz>{assinatura?.cancelaNoFim && !livre
          ? tr('A {0} já assina e você usa tudo por ela. O seu já está cancelado, tudo certo.', igrejaQueCobre)
          : livre
          ? tr('A {0} já assina, então você usa tudo sem pagar nada. Guarda os {1} pras cordas.', igrejaQueCobre, reais(plano.centavos))
          : tr('A {0} já assina e você usa tudo por ela. Pagando os dois, você só está sendo generoso demais: pode cancelar o seu.', igrejaQueCobre)}</TicoDiz>
      )}

      {assinatura && situacao && (
        <Cartao titulo={tr('Sua assinatura')}>
          <View style={estilos.linha}>
            <Texto forte>{tr('{0} · {1} por mês', plano.nome, reais(assinatura.centavos))}</Texto>
            <Etiqueta tom={situacao.tom}>{situacao.rotulo}</Etiqueta>
          </View>
          <Texto>{situacao.frase}</Texto>
          {processando
            ? <Botao secundario titulo={tr('Conferir de novo')} carregando={conferir.isPending} onPress={() => conferir.mutate()} />
            : <Botao secundario={assinatura.situacao !== 'atrasada'} desabilitado={saindo} onPress={() => portal.mutate('gerenciar')}
                titulo={livre ? tr('Ver faturas') : assinatura.situacao === 'atrasada' ? tr('Resolver o pagamento') : tr('Pagamento e faturas')} />}
          {!livre && !processando && !assinatura.cancelaNoFim && (
            <Botao secundario desabilitado={saindo} titulo={tr('Cancelar assinatura')} onPress={() => portal.mutate('cancelar')} />
          )}
        </Cartao>
      )}

      {livre && !igrejaQueCobre && (
        <Cartao titulo={tr('Plano {0}', plano.nome)}>
          <Text style={estilos.preco}>{reais(plano.centavos)}<Text style={estilos.porMes}>{' '}{tr('por mês')}</Text></Text>
          <Texto>{tr('Para quem estuda por conta própria: trilhas, aulas com nota na hora, treinos e ferramentas da Escola.')}</Texto>
          <Texto suave>{tr('Na fase de testes tudo isso já está liberado para todo mundo, com ou sem assinatura. Se a sua igreja assinar, você não precisa deste plano.')}</Texto>
          <Botao titulo={tr('Assinar o Individual')} carregando={assinar.isPending} desabilitado={saindo} onPress={() => assinar.mutate()} />
          <Texto suave>{tr('Menor de 18 anos? Peça para um responsável assinar com você.')}</Texto>
        </Cartao>
      )}
      <Texto suave>{tr('O pagamento abre na página do Stripe, que recebe o seu nome e o seu e-mail. O MyGospelBand não vê o cartão nem o CPF. Dá para cancelar quando quiser, e o plano vale até o fim do mês pago.')}</Texto>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  preco: { fontFamily: fontes.tituloForte, fontSize: 24, color: cores.texto },
  porMes: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
});
