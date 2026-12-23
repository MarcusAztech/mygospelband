import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AnotacaoDaAula, useCaderno } from '@/lib/ensino/caderno';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { BotaoVoltar } from '@/lib/voltar';

/** Tudo o que a pessoa anotou nas aulas, num lugar só. */
export default function TelaCaderno() {
  const router = useRouter();
  const { token } = useSessao();
  const { data, isPending, isError, error, refetch } = useCaderno();
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Meu caderno', headerLeft: () => <BotaoVoltar para="/minha-pratica" /> }} />
      {!token && <Cartao titulo="Meu caderno"><Texto>Entre com seu e-mail para ver o que você anotou nas aulas.</Texto><Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} /></Cartao>}
      {!!token && isPending && <ActivityIndicator />}
      {isError && <><Aviso>{`Não consegui abrir o caderno. ${error.message}`}</Aviso><Botao secundario titulo="Tentar de novo" onPress={() => refetch()} /></>}
      {data?.itens.length === 0 && (
        <Cartao titulo="Caderno em branco">
          <Texto>Em cada aula há um botão para anotar algo para você. O que escrever lá aparece aqui.</Texto>
          <Botao secundario titulo="Ir para a Escola" onPress={() => router.replace('/escola')} />
        </Cartao>
      )}
      {data?.itens.map((i) => (
        <Cartao key={i.aulaId} titulo={i.titulo}>
          <Texto suave>{INSTRUMENTOS_ENSINO[i.instrumento].rotulo}</Texto>
          <AnotacaoDaAula aulaId={i.aulaId} titulo={i.titulo} />
          <Acao titulo="Abrir a aula" rotulo={`Abrir a aula ${i.titulo}`} aoTocar={() => router.push(`/aula/${i.aulaId}`)} />
        </Cartao>
      ))}
      {!!data?.itens.length && <Texto suave>Só você vê o caderno. A liderança não tem acesso.</Texto>}
    </Tela>
  );
}
