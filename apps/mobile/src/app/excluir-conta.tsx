import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Excluir a própria conta. O endereço também vai na ficha das lojas, então precisa explicar tudo sem login. */
export default function TelaExcluirConta() {
  const router = useRouter();
  const { token, carregando } = useSessao();
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Excluir minha conta'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <Cartao titulo={tr('O que acontece')}>
        <Texto>{tr('Apagamos na hora o seu cadastro, avatar, progresso nas aulas, escalas, dias em que não pode tocar e anotações.')}</Texto>
        <Texto>{tr('As músicas que você cadastrou e os recados e mensagens que escreveu continuam com a igreja, sem o seu nome.')}</Texto>
        <Texto forte>{tr('Não dá para desfazer.')}</Texto>
      </Cartao>
      {carregando ? <ActivityIndicator color={cores.primaria} /> : token ? <Confirmar token={token} /> : (
        <Cartao titulo={tr('Entre para continuar')}>
          <Texto>{tr('Precisamos ter certeza de que a conta é sua. Você recebe um código no e-mail dela.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
    </Tela>
  );
}

function Confirmar({ token }: { token: string }) {
  const router = useRouter();
  const { sair } = useSessao();
  const cliente = useQueryClient();
  const [email, setEmail] = useState('');
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token) });
  const previa = useQuery({ queryKey: ['previa-exclusao', token], queryFn: () => api.previaExclusao(token), staleTime: 0 });
  const excluir = useMutation({
    mutationFn: () => api.excluirConta(token, email.trim()),
    onSuccess: async () => {
      await sair();
      cliente.clear();
      router.replace('/perfil');
    },
    // A igreja pode ter mudado enquanto a tela estava aberta.
    onError: () => void previa.refetch(),
  });

  if (eu.isError || previa.isError) return <Aviso>{(eu.error ?? previa.error)!.message}</Aviso>;
  if (!eu.data || !previa.data) return <ActivityIndicator color={cores.primaria} />;

  const { igrejasSemLider, igrejasApagadas } = previa.data;
  if (igrejasSemLider.length > 0) {
    return (
      <Cartao titulo={tr('Passe a liderança antes')}>
        <Texto>{tr('Só você lidera {0}. Escolha outra pessoa para liderar e volte aqui.', lista(igrejasSemLider))}</Texto>
        {igrejasSemLider.map((i) => (
          <Botao key={i.id} titulo={igrejasSemLider.length > 1 ? tr('Pessoas da {0}', i.nome) : tr('Escolher quem vai liderar')}
            onPress={() => router.push({ pathname: '/membros', params: { igrejaId: i.id } })} />
        ))}
      </Cartao>
    );
  }
  return (
    <Cartao titulo={tr('Confirmar')}>
      {igrejasApagadas.length > 0 && (
        <Aviso>{tr('Só você participa de {0}. Com a conta, saem também as músicas, os cultos e tudo que está lá. Se houver assinatura, ela é cancelada na hora.', lista(igrejasApagadas))}</Aviso>
      )}
      {previa.data.assinaturaPropria && <Aviso>{tr('A sua assinatura do plano Individual é cancelada na hora.')}</Aviso>}
      <Rotulo>{tr('Digite {0} para confirmar', eu.data.usuario.email)}</Rotulo>
      <Campo accessibilityLabel={tr('Seu e-mail, para confirmar')} value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} />
      {excluir.isError && <Aviso>{excluir.error.message}</Aviso>}
      <Botao variante="ambar" titulo={tr('Excluir minha conta para sempre')} onPress={() => excluir.mutate()} carregando={excluir.isPending}
        desabilitado={email.trim().toLowerCase() !== eu.data.usuario.email.toLowerCase()} />
      <Botao secundario titulo={tr('Desistir')} onPress={() => router.replace('/perfil')} />
    </Cartao>
  );
}

/** Sem Intl.ListFormat: o motor do app no celular não tem. */
const lista = (igrejas: { nome: string }[]) => igrejas.map((i) => i.nome).join(', ').replace(/, ([^,]*)$/, ' e $1');
