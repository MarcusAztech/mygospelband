import type { Repertorio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { EditorItens, paraEnviar, paraRascunho } from '@/lib/repertorio';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Monta ou altera um repertório pronto. O id "novo" começa do zero. */
export default function EditarRepertorio() {
  const params = useLocalSearchParams<{ id: string; igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const novo = params.id === 'novo';
  const lista = useQuery({
    queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token!, igrejaId!), enabled: !!igrejaId && !novo,
  });
  const pronto = lista.data?.itens.find((r) => r.id === params.id && !r.cultoId);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: novo ? 'Novo repertório' : 'Repertório', headerLeft: () => <BotaoVoltar para="/repertorios" /> }} />
      {(carregando || (!novo && !!igrejaId && lista.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !lider && <Cartao><Texto>Só a liderança do ministério monta repertórios.</Texto></Cartao>}
      {lider && !novo && lista.data && !pronto && <Cartao><Texto>Repertório não encontrado.</Texto></Cartao>}
      {lider && (novo || pronto) && <Formulario key={params.id} pronto={pronto} token={token!} igrejaId={igrejaId!} />}
    </Tela>
  );
}

function Formulario({ pronto, token, igrejaId }: { pronto?: Repertorio; token: string; igrejaId: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const [nome, setNome] = useState(pronto?.nome ?? '');
  const [itens, setItens] = useState(() => paraRascunho(pronto?.itens ?? []));
  const [certeza, setCerteza] = useState(false);
  const voltar = async () => {
    await cliente.invalidateQueries({ queryKey: ['repertorios', igrejaId] });
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/repertorios', params: { igrejaId } });
  };
  const salvar = useMutation({ mutationFn: () => api.salvarRepertorio(token, igrejaId, { nome: nome.trim(), itens: paraEnviar(itens) }, pronto?.id), onSuccess: voltar });
  const apagar = useMutation({ mutationFn: () => api.apagarRepertorio(token, igrejaId, pronto!.id), onSuccess: voltar });
  const erro = salvar.error ?? apagar.error;

  return (
    <Cartao>
      <Rotulo>Nome</Rotulo>
      <Campo value={nome} onChangeText={setNome} placeholder="Ceia, Domingo à noite, Jovens…" maxLength={80} />
      <EditorItens itens={itens} aoMudar={setItens} igrejaId={igrejaId} token={token} />
      {erro && <Aviso>{erro.message}</Aviso>}
      {(nome.trim().length < 2 || itens.length === 0) && <Texto suave>Para salvar, dê um nome e ponha pelo menos uma música.</Texto>}
      <Botao titulo="Salvar repertório" onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={nome.trim().length < 2 || itens.length === 0} />
      {pronto && <Acao alerta titulo={certeza ? 'Toque de novo para apagar' : 'Apagar repertório'} aoTocar={() => (certeza ? apagar.mutate() : setCerteza(true))} />}
    </Cartao>
  );
}
