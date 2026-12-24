import { tr } from '@/lib/idioma';
import { EXTENSAO_MINIMA, type ExtensaoVoz } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcharNota } from '@/lib/ensino/achar-nota';
import { descreverVoz } from '@/lib/ensino/extensao';
import { escolherVozAguda } from '@/lib/ensino/voz';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Mede a nota mais grave e a mais aguda da pessoa, para o app sugerir o tom das músicas. */
export default function TelaMinhaVoz() {
  const router = useRouter();
  const { token } = useSessao();
  const minha = useQuery({ queryKey: ['minha-voz', token], queryFn: () => api.minhaVoz(token!), enabled: !!token });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Minha voz'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {!token && (
        <Cartao titulo={tr('Minha voz')}>
          <Texto>{tr('Entre com seu e-mail para guardar a sua extensão e receber o tom de cada música.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && minha.isPending && <ActivityIndicator />}
      {minha.isError && <Aviso>{tr('Não consegui abrir a sua voz. {0}', minha.error.message)}</Aviso>}
      {!!token && minha.data && <Medir token={token} salva={minha.data.voz} />}
    </Tela>
  );
}

/** Acima disto, no meio da extensão, os exercícios de canto soam melhor na oitava de cima. */
const MEIO_AGUDO = 60;

function Medir({ token, salva }: { token: string; salva: ExtensaoVoz | null }) {
  const cliente = useQueryClient();
  const [grave, setGrave] = useState(salva?.grave ?? null);
  const [aguda, setAguda] = useState(salva?.aguda ?? null);
  const guardar = useMutation({
    mutationFn: (voz: ExtensaoVoz | null) => api.definirMinhaVoz(token, voz),
    onSuccess: ({ voz }) => {
      cliente.setQueryData(['minha-voz', token], { voz });
      void cliente.invalidateQueries({ queryKey: ['tons-por-voz'] });
      if (voz) escolherVozAguda((voz.grave + voz.aguda) / 2 >= MEIO_AGUDO);
      else { setGrave(null); setAguda(null); }
    },
  });
  const completa = grave !== null && aguda !== null;
  const curta = completa && aguda - grave < EXTENSAO_MINIMA;
  const mudou = grave !== (salva?.grave ?? null) || aguda !== (salva?.aguda ?? null);

  return (
    <>
      <TicoDiz humor="sorrindo">{tr('Aqueça antes, sem heroísmo. Vale a nota que você segura num domingo de manhã, não a do chuveiro.')}</TicoDiz>
      <Cartao titulo={tr('Minha extensão')}>
        <AcharNota rotulo={tr('Nota mais grave')} lado="grave" valor={grave} inicial={52} aoMudar={setGrave} />
        <AcharNota rotulo={tr('Nota mais aguda')} lado="aguda" valor={aguda} inicial={67} aoMudar={setAguda} />
        {completa && !curta && <Texto forte>{descreverVoz({ grave, aguda })}</Texto>}
        {curta && <Aviso>{tr('A nota mais aguda precisa ficar bem acima da mais grave. Meça de novo ou ajuste nos botões.')}</Aviso>}
        {guardar.isError && <Aviso>{tr('Não consegui guardar. {0}', guardar.error.message)}</Aviso>}
        {guardar.isSuccess && !mudou && <Texto suave>{salva ? tr('Salvo ✓') : tr('Apagado ✓')}</Texto>}
        <Botao titulo={tr('Guardar a minha voz')} onPress={() => guardar.mutate({ grave: grave!, aguda: aguda! })} carregando={guardar.isPending} desabilitado={!completa || curta || !mudou} />
        {salva && <Acao alerta titulo={tr('Apagar a minha extensão')} aoTocar={() => guardar.mutate(null)} />}
      </Cartao>
      <Texto suave>{tr('Quem é da sua igreja vê só o tom sugerido para você em cada música. As notas da sua voz ficam com você. O som do microfone é analisado no aparelho e não é gravado nem enviado.')}</Texto>
    </>
  );
}
