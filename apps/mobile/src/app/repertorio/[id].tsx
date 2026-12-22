import type { Repertorio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Fila, Rotulo } from '@/lib/musicas/campos-musica';
import { guardarNaAba, lerDaAba, tirarDaAba } from '@/lib/musicas/guardar-na-aba';
import { PainelSugerir } from '@/lib/musicas/sugerir-lista-tela';
import { EditorItens, itemDaMusica, paraEnviar, paraRascunho, type ItemRascunho } from '@/lib/repertorio';
import { cores } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Monta ou altera um repertório pronto. O id "novo" começa do zero. */
export default function EditarRepertorio() {
  const params = useLocalSearchParams<{ id: string; igrejaId?: string; copiar?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const novo = params.id === 'novo';
  const lista = useQuery({
    queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token!, igrejaId!), enabled: !!igrejaId && (!novo || !!params.copiar),
  });
  const pronto = lista.data?.itens.find((r) => r.id === params.id && !r.cultoId);
  const modelo = novo && params.copiar ? lista.data?.itens.find((r) => r.id === params.copiar) : undefined;
  const esperando = !!igrejaId && (!novo || !!params.copiar) && lista.isPending;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: novo ? 'Novo repertório' : 'Repertório', headerLeft: () => <BotaoVoltar para="/repertorios" /> }} />
      {(carregando || esperando) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !lider && <Cartao><Texto>Só a liderança do ministério monta repertórios.</Texto></Cartao>}
      {lider && !novo && lista.data && !pronto && <Cartao><Texto>Repertório não encontrado.</Texto></Cartao>}
      {lider && !esperando && (novo || pronto) && <Formulario key={params.id} pronto={pronto} modelo={modelo} token={token!} igrejaId={igrejaId!} />}
    </Tela>
  );
}

interface Aberto { nome: string; itens: ItemRascunho[] }

/** O modelo é a lista copiada: as músicas entram no formulário e a original não muda. */
function Formulario({ pronto, modelo, token, igrejaId }: { pronto?: Repertorio; modelo?: Repertorio; token: string; igrejaId: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const [inicio] = useState<Aberto>(() => ({
    nome: pronto?.nome ?? (modelo?.nome ? `${modelo.nome} (cópia)`.slice(0, 80) : ''), itens: paraRascunho((pronto ?? modelo)?.itens ?? []),
  }));
  const chave = `pronto.${igrejaId}.${pronto?.id ?? (modelo ? `copia.${modelo.id}` : 'novo')}`;
  // Vale só se o repertório salvo ainda é o de quando a pessoa começou a mexer.
  const [retomado, setRetomado] = useState(() => {
    const a = lerDaAba<{ inicio: Aberto; aberto: Aberto }>(chave);
    return a && JSON.stringify(a.inicio) === JSON.stringify(inicio) ? a.aberto : null;
  });
  const [nome, setNome] = useState(retomado?.nome ?? inicio.nome);
  const [itens, setItens] = useState(retomado?.itens ?? inicio.itens);
  const [sugerindo, setSugerindo] = useState(false);
  const mudou = JSON.stringify({ nome, itens }) !== JSON.stringify(inicio);
  useEffect(() => { if (mudou) guardarNaAba(chave, { inicio, aberto: { nome, itens } }); else tirarDaAba(chave); }, [mudou, chave, inicio, nome, itens]);
  const [certeza, setCerteza] = useState(false);
  const voltar = async () => {
    tirarDaAba(chave);
    await cliente.invalidateQueries({ queryKey: ['repertorios', igrejaId] });
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/repertorios', params: { igrejaId } });
  };
  const salvar = useMutation({ mutationFn: () => api.salvarRepertorio(token, igrejaId, { nome: nome.trim(), itens: paraEnviar(itens) }, pronto?.id), onSuccess: voltar });
  const apagar = useMutation({ mutationFn: () => api.apagarRepertorio(token, igrejaId, pronto!.id), onSuccess: voltar });
  const erro = salvar.error ?? apagar.error;

  return (
    <Cartao>
      {retomado && mudou && (
        <>
          <Texto>Continuei de onde você parou.</Texto>
          <Fila><Acao titulo={pronto ? 'Voltar para o que está salvo' : 'Começar de novo'} aoTocar={() => { setNome(inicio.nome); setItens(inicio.itens); setRetomado(null); }} /></Fila>
        </>
      )}
      <Rotulo>Nome</Rotulo>
      <Campo value={nome} onChangeText={setNome} placeholder="Ceia, Domingo à noite, Jovens…" maxLength={80} />
      <Fila><Acao titulo={sugerindo ? 'Fechar a sugestão' : 'Sugerir as músicas'} aoTocar={() => setSugerindo((s) => !s)} /></Fila>
      {sugerindo && (
        <PainelSugerir data={null} igrejaId={igrejaId} token={token} naLista={itens.map((i) => i.musicaId)}
          aoSugerir={(tirar, por) => setItens((v) => [...v.filter((i) => !tirar.includes(i.musicaId)), ...por.map(itemDaMusica)])} />
      )}
      <EditorItens itens={itens} aoMudar={setItens} igrejaId={igrejaId} token={token} />
      {erro && <Aviso>{erro.message}</Aviso>}
      {(nome.trim().length < 2 || itens.length === 0) && <Texto suave>Para salvar, dê um nome e ponha pelo menos uma música.</Texto>}
      <Botao titulo="Salvar repertório" onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={nome.trim().length < 2 || itens.length === 0} />
      {pronto && <Acao alerta titulo={certeza ? 'Toque de novo para apagar' : 'Apagar repertório'} aoTocar={() => (certeza ? apagar.mutate() : setCerteza(true))} />}
    </Cartao>
  );
}
