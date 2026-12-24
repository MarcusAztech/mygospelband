import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaCifra } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoCifra } from '@/lib/ensino/cartao-cifra';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { NIVEIS_CIFRA, notaDaCifra } from '@/lib/ensino/tirar-cifra';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Ouvir acordes seguidos e escrever a cifra, como quem tira uma música de ouvido. */
export default function TelaTirarCifra() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['cifra', token, vez, nivel], queryFn: () => api.rodadaCifra(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Tirar a cifra'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Tirar a cifra')}>
          <Texto>{tr('Entre com seu e-mail para o treino seguir o seu nível e usar os tons das suas músicas.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{tr('Não consegui montar a rodada. {0}', rodada.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, trechos }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaCifra; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [conferidos, setConferidos] = useState<boolean[][]>([]);
  const guardar = useGuardarPratica('cifra', nivel);
  const nota = notaDaCifra(conferidos);
  const avancar = () => {
    if (etapa + 1 === trechos.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const t = trechos[etapa];
  if (t) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={trechos.length} />
        {etapa === 0 && conferidos.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_CIFRA[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_CIFRA[nivel].explica)}</Texto>
          </View>
        )}
        {etapa === 0 && <TicoDiz humor="sorrindo">{tr('Siga a nota mais grave: na maioria das vezes, é ela que dá nome ao acorde. Depois decida se ele soa maior ou menor.')}</TicoDiz>}
        <CartaoCifra key={etapa} t={t} etapa={etapa} total={trechos.length} aoConferir={(c) => setConferidos([...conferidos, c])} aoAvancar={avancar} />
      </>
    );
  }
  const todos = conferidos.flat();
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_CIFRA[nivel].nome.toLowerCase())}>
        <Texto claro>{tr('Você escreveu certo {0} de {1} acordes.', todos.filter(Boolean).length, todos.length)}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 70 ? tr('É assim que se tira uma música: um pedaço de cada vez. Experimente com uma do próximo culto.') : tr('Ouça uma vez só para o baixo e cante junto. Os nomes ficam mais fáceis depois disso.')}
      </TicoDiz>
      <DepoisDaPratica tipo="cifra" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
