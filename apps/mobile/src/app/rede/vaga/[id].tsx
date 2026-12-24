import { tr } from '@/lib/idioma';
import { fraseDoValor, lerReais, MAX_CACHE_CENTAVOS, nomeDaCidade, reais, type VagaRede, type VagaRedeAberta } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { Acao, Aviso, Fila, Rotulo } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { LinhaConvite } from '@/lib/rede/convites';
import { fraseDaReputacao, fraseDosAvisados, situacaoDaVaga } from '@/lib/rede/dados';
import { BloquearOuDenunciar } from '@/lib/rede/seguranca';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Uma vaga: quem abriu vê quem se ofereceu; os outros leem e se oferecem. */
export default function TelaVaga() {
  const { id, avisados } = useLocalSearchParams<{ id: string; avisados?: string }>();
  const router = useRouter();
  const { token, carregando } = useSessao();
  const q = useQuery({
    queryKey: ['rede', 'vaga', id, token], queryFn: () => api.vagaDaRede(token!, id), enabled: !!token, retry: false,
    refetchInterval: (c) => (c.state.data?.vaga.minha && c.state.data.vaga.situacao === 'aberta' ? 15_000 : false),
  });
  const v = q.data?.vaga;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Vaga para tocar'), headerLeft: () => <BotaoVoltar para="/rede?aba=vagas" /> }} />
      {(carregando || (!!token && q.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !token && <Cartao><Texto>{tr('Entre com a sua conta para ver a vaga.')}</Texto><Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} /></Cartao>}
      {q.isError && !q.data && <Aviso>{tr('Esta vaga não está mais aberta.')}</Aviso>}
      {v && avisados !== undefined && v.minha && v.situacao === 'aberta' && <TicoDiz>{fraseDosAvisados(Number(avisados) || 0)}</TicoDiz>}
      {v && <Detalhes v={v} />}
      {v?.minha && <MinhaVaga aberta={q.data!} token={token!} />}
      {v && !v.minha && (
        <>
          <Oferecer v={v} token={token!} />
          <BloquearOuDenunciar token={token!} usuarioId={v.autor.usuarioId} nome={v.autor.nome} vagaId={v.id} />
        </>
      )}
    </Tela>
  );
}

function Detalhes({ v }: { v: VagaRede }) {
  const s = situacaoDaVaga(v);
  return (
    <Cartao titulo={tr('Precisa-se: {0}', tr(FUNCAO_DO_INSTRUMENTO[v.instrumento]).toLowerCase())}>
      {s && <Etiqueta tom={s.tom}>{s.rotulo}</Etiqueta>}
      <Texto forte>{dataBonita(v.quando)}</Texto>
      <Texto>{`📍 ${v.local ? `${v.local}, ` : ''}${nomeDaCidade(v.cidade)}`}</Texto>
      <Texto>{`💰 ${fraseDoValor(v.valorCentavos)}`}</Texto>
      {v.pedeVeiculo && <Texto>{tr('🚗 Precisa ir de carro ou moto própria')}</Texto>}
      {v.pedeInstrumento && <Texto>{tr('🎒 Precisa levar o instrumento')}</Texto>}
      {!!v.detalhes && <Texto>{`“${v.detalhes}”`}</Texto>}
      {!v.minha && (
        <View>
          <Texto suave>{v.igreja ? tr('{0}, por {1}', v.igreja, v.autor.nome) : tr('Quem chama: {0}', v.autor.nome)}</Texto>
          {v.autor.reputacao && <Texto forte>{fraseDaReputacao(v.autor.reputacao)}</Texto>}
          {!v.conviteId && <Texto suave>{tr('O endereço aparece quando você se oferece.')}</Texto>}
        </View>
      )}
    </Cartao>
  );
}

function MinhaVaga({ aberta: { vaga: v, ofertas }, token }: { aberta: VagaRedeAberta; token: string }) {
  const cliente = useQueryClient();
  const [fechando, setFechando] = useState(false);
  const mudar = useMutation({
    mutationFn: (abrir: boolean) => api.mudarVaga(token, v.id, abrir),
    onSuccess: () => { setFechando(false); return cliente.invalidateQueries({ queryKey: ['rede'] }); },
  });
  return (
    <>
      <Cartao titulo={tr('Quem se ofereceu')}>
        {ofertas.length === 0 && <Texto suave>{v.situacao === 'aberta' ? tr('Ninguém ainda. Quando alguém se oferecer, aparece aqui e no Hoje.') : tr('Ninguém se ofereceu.')}</Texto>}
        {ofertas.map((c) => <LinhaConvite key={c.id} c={c} />)}
      </Cartao>
      {mudar.isError && <Aviso>{mudar.error.message}</Aviso>}
      {v.situacao === 'aberta' && !fechando && <Fila><Acao alerta titulo={tr('Fechar a vaga')} aoTocar={() => setFechando(true)} /></Fila>}
      {fechando && (
        <Cartao>
          <Texto>{ofertas.some((c) => c.situacao === 'aberto') ? tr('Fechar dispensa quem está esperando a sua resposta.') : tr('A vaga sai da busca.')}</Texto>
          <Botao variante="ambar" titulo={tr('Fechar a vaga')} onPress={() => mudar.mutate(false)} carregando={mudar.isPending} />
          <Fila><Acao titulo={tr('Voltar')} aoTocar={() => setFechando(false)} /></Fila>
        </Cartao>
      )}
      {v.situacao === 'fechada' && new Date(v.quando) > new Date() && !ofertas.some((c) => c.situacao === 'aceito') && <Botao secundario titulo={tr('Abrir de novo')} onPress={() => mudar.mutate(true)} carregando={mudar.isPending} />}
    </>
  );
}

function Oferecer({ v, token }: { v: VagaRede; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const minha = useQuery({ queryKey: ['rede', 'eu', token], queryFn: () => api.minhaRede(token) });
  const [como, setComo] = useState<'igual' | 'outro'>('igual');
  const [valor, setValor] = useState('');
  const [texto, setTexto] = useState('');
  const outro = lerReais(valor);
  const ruim = como === 'outro' && (outro === null || outro < 100 || outro > MAX_CACHE_CENTAVOS);
  const oferecer = useMutation({
    mutationFn: () => api.oferecerNaVaga(token, v.id, { valorCentavos: como === 'outro' ? outro : v.valorCentavos, texto: texto.trim() }),
    onSuccess: (c) => { void cliente.invalidateQueries({ queryKey: ['rede'] }); router.replace(`/rede/convite/${c.id}`); },
  });
  if (v.conviteId) return <Botao titulo={tr('Ver a conversa')} onPress={() => router.push(`/rede/convite/${v.conviteId!}`)} />;
  if (v.situacao !== 'aberta' || !minha.data) return null;
  if (!minha.data.perfil) {
    return (
      <Cartao titulo={tr('Quer tocar?')}>
        <Texto>{tr('Antes, preencha o seu perfil na rede. É por ele que a pessoa conhece você.')}</Texto>
        <Botao titulo={tr('Preencher meu perfil')} onPress={() => router.push('/rede?aba=perfil')} />
      </Cartao>
    );
  }
  return (
    <Cartao titulo={tr('Quer tocar?')}>
      <Pilulas opcoes={[{ valor: 'igual', rotulo: v.valorCentavos === null ? tr('Como voluntário') : tr('Por {0}', reais(v.valorCentavos)) }, { valor: 'outro', rotulo: v.valorCentavos === null ? tr('Pedir cachê') : tr('Pedir outro valor') }]}
        valor={como} aoEscolher={setComo} />
      {como === 'outro' && (
        <>
          <Rotulo>{tr('Quanto você pede, em reais?')}</Rotulo>
          <Campo value={valor} onChangeText={setValor} keyboardType="numbers-and-punctuation" placeholder="200" accessibilityLabel={tr('Valor em reais')} maxLength={10} />
        </>
      )}
      <Campo value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel={tr('Mensagem')} placeholder={tr('Uma mensagem para quem abriu (opcional)')} />
      {oferecer.isError && <Aviso>{oferecer.error.message}</Aviso>}
      <Botao titulo={tr('Quero tocar')} onPress={() => oferecer.mutate()} carregando={oferecer.isPending} desabilitado={ruim} />
      <Texto suave>{tr('Quem abriu vê o seu perfil e responde. Só fica combinado quando a pessoa aceitar.')}</Texto>
    </Cartao>
  );
}
