import { buscarPlano, limitesDoPlano, passaDoPlano, reais, type IdPlano, type Plano } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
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
  const assinar = useMutation({ mutationFn: (plano: IdPlano) => api.assinarPlano(token!, igrejaId!, plano), onSuccess: irPara });
  const portal = useMutation({ mutationFn: (acao: 'gerenciar' | 'cancelar') => api.portalAssinatura(token!, igrejaId!, acao), onSuccess: irPara });

  // Na volta do Stripe, pergunta na hora em vez de esperar o aviso dele.
  const conferiu = useRef(false);
  const { mutate: conferirAgora } = conferir;
  useEffect(() => {
    if (!pode || !params.volta || conferiu.current) return;
    conferiu.current = true;
    conferirAgora();
  }, [pode, params.volta, conferirAgora]);

  const cabecalho = <Stack.Screen options={{ headerShown: true, title: 'Plano e assinatura', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />;
  if (carregando) return <Tela>{cabecalho}<ActivityIndicator color={cores.primaria} /></Tela>;
  if (!token) {
    return (
      <Tela>
        {cabecalho}
        <Cartao>
          <Texto>Entre com a conta de quem lidera para ver o plano da igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (!lider) return <Tela>{cabecalho}<TicoDiz>Plano é conversa da liderança. Você toca, eles pagam. Bom acordo.</TicoDiz></Tela>;
  if (dados.isPending) return <Tela>{cabecalho}<ActivityIndicator color={cores.primaria} /></Tela>;
  if (dados.isError) return <Tela>{cabecalho}<Cartao><Texto>{dados.error.message}</Texto><Botao secundario titulo="Tentar de novo" onPress={() => void dados.refetch()} /></Cartao></Tela>;

  const { ligada, teste, planos, uso, assinatura } = dados.data;
  const atual = assinatura && assinatura.situacao !== 'encerrada' ? buscarPlano(assinatura.plano) : undefined;

  if (!naWeb || !ligada) {
    return (
      <Tela>
        {cabecalho}
        <Cartao titulo={igreja?.nome}>
          <Texto>{atual ? `Plano ${atual.nome}.` : 'Nenhum plano ativo.'}</Texto>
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
      {teste && (
        <Cartao>
          <Etiqueta tom="ambar">Modo de teste</Etiqueta>
          <Texto>Pode assinar à vontade: nenhum valor é cobrado. Use o cartão 4242 4242 4242 4242, qualquer validade futura e qualquer código. Não use um cartão de verdade.</Texto>
        </Cartao>
      )}
      {conferir.isPending && <Texto suave>Conferindo o pagamento…</Texto>}
      {erro && <Cartao><Texto>{erro.message}</Texto></Cartao>}

      <Cartao titulo={igreja?.nome}>
        {assinatura && situacao ? (
          <>
            <View style={estilos.linha}>
              <Texto forte>{`${buscarPlano(assinatura.plano)!.nome} · ${reais(assinatura.centavos)} por mês`}</Texto>
              <Etiqueta tom={situacao.tom}>{situacao.rotulo}</Etiqueta>
            </View>
            <Texto>{situacao.frase}</Texto>
          </>
        ) : <Texto>Nenhum plano ativo.</Texto>}
        <Texto suave>{fraseDoUso(uso)}</Texto>
        {excesso && <Texto>{`${excesso} Nada foi bloqueado.`}</Texto>}
        {assinatura?.situacao === 'processando' && <Botao secundario titulo="Conferir de novo" carregando={conferir.isPending} onPress={() => conferir.mutate()} />}
        {assinatura && assinatura.situacao !== 'processando' && (
          <Botao secundario={assinatura.situacao !== 'atrasada'} desabilitado={saindo}
            titulo={podeAssinar(assinatura) ? 'Ver faturas' : assinatura.situacao === 'atrasada' ? 'Resolver o pagamento' : 'Trocar plano ou pagamento'}
            onPress={() => portal.mutate('gerenciar')} />
        )}
        {assinatura && !podeAssinar(assinatura) && assinatura.situacao !== 'processando' && !assinatura.cancelaNoFim && (
          <Botao secundario desabilitado={saindo} titulo="Cancelar assinatura" onPress={() => portal.mutate('cancelar')} />
        )}
      </Cartao>

      {planos.map((p) => (
        <CartaoPlano key={p.id} plano={p} excesso={passaDoPlano(p, uso)} atual={p.id === atual?.id}
          aoAssinar={podeAssinar(assinatura) && p.aberto ? () => assinar.mutate(p.id) : undefined}
          carregando={assinar.isPending && assinar.variables === p.id} desabilitado={saindo} />
      ))}
      <Texto suave>O pagamento abre na página do Stripe, que recebe o nome da igreja e o seu e-mail. O MyGospelBand não vê o cartão nem o CPF ou CNPJ. Dá para cancelar quando quiser, e o plano vale até o fim do mês pago.</Texto>
    </Tela>
  );
}

const fraseDoUso = (uso: { pessoas: number; ministerios: number }) =>
  `Hoje a igreja tem ${uso.pessoas} ${uso.pessoas === 1 ? 'pessoa' : 'pessoas'} e ${uso.ministerios} ${uso.ministerios === 1 ? 'ministério' : 'ministérios'}.`;

function CartaoPlano({ plano, excesso, atual, aoAssinar, carregando, desabilitado }: {
  plano: Plano; excesso: string | null; atual: boolean; aoAssinar?: () => void; carregando: boolean; desabilitado: boolean;
}) {
  return (
    <Cartao titulo={plano.nome} acao={atual ? <Etiqueta tom="marca">Seu plano</Etiqueta> : !plano.aberto ? <Etiqueta>Em breve</Etiqueta> : undefined}>
      <Text style={estilos.preco}>{reais(plano.centavos)}<Text style={estilos.porMes}> por mês</Text></Text>
      <Texto>{limitesDoPlano(plano)}</Texto>
      {aoAssinar && excesso && <Texto suave>{`${excesso} Dá para assinar assim mesmo.`}</Texto>}
      {aoAssinar && <Botao titulo={`Assinar o ${plano.nome}`} carregando={carregando} desabilitado={desabilitado} onPress={aoAssinar} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  preco: { fontFamily: fontes.tituloForte, fontSize: 24, color: cores.texto },
  porMes: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
});
