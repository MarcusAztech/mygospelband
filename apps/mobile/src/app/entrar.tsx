import { tr } from '@/lib/idioma';
import { useMutation } from '@tanstack/react-query';
import { type Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { PrivacidadeETermos } from '@/lib/privacidade';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';

/** Entrar com e-mail e código de 6 números (sem senha para esquecer). */
export default function Entrar() {
  const router = useRouter();
  const { guardar } = useSessao();
  const { voltar } = useLocalSearchParams<{ voltar?: string }>();
  // Como primeira tela do app não há para onde voltar; vindo de outra (o convite), mostra o topo com Voltar.
  const primeira = !router.canGoBack();
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email');

  const pedirCodigo = useMutation({
    mutationFn: () => api.pedirCodigo(email.trim()),
    onSuccess: () => setEtapa('codigo'),
  });
  const entrar = useMutation({
    mutationFn: (digitado: string) => api.entrar(email.trim(), digitado, `${Platform.OS}`),
    onSuccess: async (sessao) => {
      await guardar(sessao.token);
      // Volta para a tela que abriu o login (o convite), sem empilhar outra cópia das abas.
      if (router.canGoBack()) router.back();
      // Só caminhos do próprio app: o endereço vem do link.
      else router.replace((voltar?.startsWith('/') && !voltar.startsWith('//') ? voltar : '/') as Href);
    },
  });

  return (
    <Tela titulo={primeira ? tr('MyGospelBand') : undefined} subtitulo={primeira ? tr('Entre para ver sua escala e começar a treinar') : undefined}>
      <Stack.Screen options={{ headerShown: !primeira, title: tr('Entrar') }} />
      <TicoDiz humor={etapa === 'codigo' ? 'animado' : 'sorrindo'}>
        {etapa === 'email' ? tr('Me diz teu e-mail que eu mando um código. Senha é coisa do passado.') : tr('Mandei! Olha a caixa de entrada (e o spam, que às vezes ele se esconde lá).')}
      </TicoDiz>
      {etapa === 'email' ? (
        <Cartao titulo={tr('Qual é o seu e-mail?')}>
          <Texto suave>{tr('Vamos mandar um código de 6 números. Não precisa de senha.')}</Texto>
          <Campo
            value={email}
            onChangeText={setEmail}
            placeholder={tr('voce@exemplo.com')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            inputMode="email"
            onSubmitEditing={() => pedirCodigo.mutate()}
          />
          {pedirCodigo.isError && <Texto>{pedirCodigo.error.message}</Texto>}
          <Botao titulo={tr('Mandar código')} onPress={() => pedirCodigo.mutate()} carregando={pedirCodigo.isPending}
            desabilitado={!email.includes('@')} />
        </Cartao>
      ) : (
        <Cartao titulo={tr('Digite o código')}>
          <Texto suave>{tr('Mandamos para {0}. Ele vale por 10 minutos.', email.trim())}</Texto>
          <Campo
            style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center', fontFamily: 'Fredoka_600SemiBold' }}
            value={codigo}
            onChangeText={(t) => {
              const novo = t.replace(/\D/g, '').slice(0, 6);
              setCodigo(novo);
              // Com os 6 números já entra, sem precisar tocar no botão.
              if (novo.length === 6 && novo !== codigo && !entrar.isPending) entrar.mutate(novo);
            }}
            autoFocus
            placeholder="000000"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            onSubmitEditing={() => { if (codigo.length === 6 && !entrar.isPending) entrar.mutate(codigo); }}
          />
          {entrar.isError && <Texto>{entrar.error.message}</Texto>}
          <Botao titulo={tr('Entrar')} onPress={() => entrar.mutate(codigo)} carregando={entrar.isPending}
            desabilitado={codigo.length !== 6} />
          <Botao secundario titulo={tr('Usar outro e-mail')} onPress={() => { setEtapa('email'); setCodigo(''); }} />
        </Cartao>
      )}
      {primeira && (
        <>
          <Botao secundario titulo={tr('Aparência e idioma')} onPress={() => router.push('/aparencia')} />
          <PrivacidadeETermos />
        </>
      )}
    </Tela>
  );
}
