import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaPuxar } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoPuxar, nomeParaPuxar } from '@/lib/ensino/cartao-puxar';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { fraseDoPuxar, NIVEIS_PUXAR, notaDoPuxar, type Puxada } from '@/lib/ensino/puxar';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Começar a música no andamento certo, de memória, como quem puxa a banda. */
export default function TelaPuxar() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['puxar', token, vez, nivel, musicaId, cultoId], queryFn: () => api.rodadaPuxar(token!, nivel, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Puxar a música'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Puxar a música')}>
          <Texto>{tr('Entre com seu e-mail para o treino seguir o seu nível e usar as músicas dos seus cultos.')}</Texto>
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

function Rodada({ rodada: { nivel, itens }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaPuxar; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [puxadas, setPuxadas] = useState<Puxada[]>([]);
  const guardar = useGuardarPratica('puxar', nivel);
  const nota = notaDoPuxar(puxadas.map((p) => p.nota));
  const conferir = useCallback((p: Puxada) => setPuxadas((antes) => [...antes, p]), []);
  const avancar = () => {
    if (etapa + 1 === itens.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const musica = itens[etapa];
  if (musica) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={itens.length} />
        {etapa === 0 && puxadas.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_PUXAR[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_PUXAR[nivel].explica)}</Texto>
          </View>
        )}
        <CartaoPuxar key={etapa} musica={musica} etapa={etapa} total={itens.length} aoConferir={conferir} aoAvancar={avancar} />
        {etapa === 0 && puxadas.length === 0 && <TicoDiz humor="sorrindo">{tr('Não comece pela contagem. Cante o refrão por dentro e só depois bata: a letra lembra o andamento melhor do que o número.')}</TicoDiz>}
      </>
    );
  }
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_PUXAR[nivel].nome.toLowerCase())}>
        {puxadas.map((p, i) => <Texto claro key={i}>{tr('{0}: você puxou a {1}, o certo é {2}.', nomeParaPuxar(itens[i]!), p.comparado, itens[i]!.bpm)}</Texto>)}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>{fraseDoPuxar(puxadas.map((p, i) => ({ comparado: p.comparado, bpm: itens[i]!.bpm })))}</TicoDiz>
      <DepoisDaPratica tipo="puxar" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
