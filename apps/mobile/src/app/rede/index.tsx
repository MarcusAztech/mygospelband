import { tr } from '@/lib/idioma';
import { IDADE_DA_REDE } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { DizerNascimento } from '@/lib/ensino/acesso-professor';
import { INSTRUMENTOS } from '@/lib/ministerio/cores';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { BuscarNaRede } from '@/lib/rede/buscar';
import { ConvitesDaRede } from '@/lib/rede/convites';
import { MeuPerfilNaRede } from '@/lib/rede/perfil';
import { VagasDaRede } from '@/lib/rede/vagas';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const ABAS = [{ valor: 'buscar', rotulo: tr('Músicos') }, { valor: 'vagas', rotulo: tr('Vagas') }, { valor: 'convites', rotulo: tr('Convites') }, { valor: 'perfil', rotulo: tr('Meu perfil') }] as const;
type Aba = (typeof ABAS)[number]['valor'];

/** Rede de músicos: achar quem toca por perto, convidar com cachê ou voluntário e aparecer para outras igrejas. Só para maiores de 18. */
export default function TelaRede() {
  const params = useLocalSearchParams<{ aba?: string; cultoId?: string; igrejaId?: string; instrumento?: string }>();
  const router = useRouter();
  const { token, carregando } = useSessao();
  const [aba, setAba] = useState<Aba>(ABAS.find((a) => a.valor === params.aba)?.valor ?? 'buscar');
  const minha = useQuery({ queryKey: ['rede', 'eu', token], queryFn: () => api.minhaRede(token!), enabled: !!token });
  // Veio da escala de um encontro: o convite leva a data e o local dele.
  const doEncontro = !!params.cultoId && !!params.igrejaId;
  const cultos = useQuery({ queryKey: ['cultos', params.igrejaId], queryFn: () => api.cultos(token!, params.igrejaId!), enabled: !!token && doEncontro });
  const culto = cultos.data?.itens.find((c) => c.id === params.cultoId);
  const acesso = minha.data?.acesso;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Rede de músicos'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {(carregando || (!!token && minha.isPending) || (acesso === 'liberado' && doEncontro && cultos.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !token && (
        <Cartao>
          <Texto>{tr('Ache quem toca perto da sua igreja, ou apareça para quem procura.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {minha.isError && <Aviso>{minha.error.message}</Aviso>}
      {acesso === 'falta_idade' && (
        <>
          <TicoDiz>{tr('Aqui igreja acha músico e músico acha igreja. Só para maiores de {0}, então preciso saber quando você nasceu.', IDADE_DA_REDE)}</TicoDiz>
          <DizerNascimento aoGuardar={(data) => api.dizerIdadeNaRede(token!, data)} porque={tr('A rede de músicos é só para quem tem {0} anos ou mais.', IDADE_DA_REDE)} sigilo={tr('A data não aparece para ninguém.')} />
        </>
      )}
      {acesso === 'menor' && <TicoDiz>{tr('A rede é só para maiores de {0}. Até lá, treina: quando chegar tua vez, vão brigar por você.', IDADE_DA_REDE)}</TicoDiz>}
      {acesso === 'suspenso' && <Cartao titulo={tr('Conta suspensa na rede')}><Texto>{tr('Quem cuida do MyGospelBand tirou a sua conta da rede de músicos depois de uma denúncia. O resto do app continua funcionando. Para contestar, use o contato que está nos termos de uso, no Perfil.')}</Texto></Cartao>}
      {acesso === 'suspenso' && <ConvitesDaRede token={token!} />}
      {acesso === 'liberado' && !(doEncontro && cultos.isPending) && (
        <>
          <Pilulas opcoes={[...ABAS]} valor={aba} aoEscolher={setAba} />
          {(aba === 'buscar' || aba === 'vagas') && doEncontro && !culto && <Aviso>{tr('Não achei esse encontro. O app vai pedir a data e o local.')}</Aviso>}
          {aba === 'buscar' && (
            <BuscarNaRede token={token!} perfil={minha.data!.perfil} encontro={culto ? { culto, igrejaId: params.igrejaId! } : null}
              instrumentoPedido={INSTRUMENTOS.find((i) => i === params.instrumento) ?? null} />
          )}
          {aba === 'vagas' && (
            <VagasDaRede token={token!} perfil={minha.data!.perfil} encontro={culto ? { culto, igrejaId: params.igrejaId! } : null}
              instrumentoPedido={INSTRUMENTOS.find((i) => i === params.instrumento) ?? null} />
          )}
          {aba === 'convites' && <ConvitesDaRede token={token!} />}
          {aba === 'perfil' && <MeuPerfilNaRede token={token!} minha={minha.data!} />}
        </>
      )}
    </Tela>
  );
}
