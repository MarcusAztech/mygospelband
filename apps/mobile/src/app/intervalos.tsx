import type { NivelOuvido, RodadaIntervalos } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoPergunta } from '@/lib/ensino/cartao-pergunta';
import { DistanciaNoInstrumento } from '@/lib/ensino/distancia-no-instrumento';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarAcordes } from '@/lib/ensino/som';
import { distanciaEmSons, NIVEIS_INTERVALOS, notaDaRodada, PERGUNTA_DO_SENTIDO } from '@/lib/ensino/treino-ouvido';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Oito perguntas: o app toca duas notas e a pessoa diz a distância entre elas. */
export default function TelaIntervalos() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['intervalos', token, vez, nivel], queryFn: () => api.rodadaIntervalos(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Distância entre notas', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Distância entre notas">
          <Texto>Entre com seu e-mail para o treino seguir o seu nível.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{`Não consegui montar a rodada. ${rodada.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, perguntas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaIntervalos; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [respostas, setRespostas] = useState<number[]>([]);
  const guardar = useGuardarPratica('intervalos', nivel);
  const nota = notaDaRodada(perguntas, respostas);
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const p = perguntas[etapa];
  if (p) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={perguntas.length} />
        {etapa === 0 && respostas.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_INTERVALOS[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{`${NIVEIS_INTERVALOS[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
          </View>
        )}
        {etapa === 0 && (
          <TicoDiz humor="sorrindo">
            É essa distância que você ouve na segunda voz e no começo de uma melodia. Use fone, se tiver.
          </TicoDiz>
        )}
        <CartaoPergunta key={etapa} p={{ ...p, pergunta: PERGUNTA_DO_SENTIDO[p.sentido] }} tocarOpcao={(opcao) => tocarAcordes(distanciaEmSons(p, opcao))}
          etapa={etapa} total={perguntas.length} resposta={respostas[etapa] ?? null} aoResponder={(r) => setRespostas([...respostas, r])} aoAvancar={avancar} depois={<DistanciaNoInstrumento p={p} />} />
      </>
    );
  }
  const certas = perguntas.filter((x, i) => respostas[i] === x.certa).length;
  // Só as distâncias que escaparam, sem repetir.
  const escaparam = [...new Set(perguntas.flatMap((x, i) => (respostas[i] === x.certa ? [] : [x.opcoes[x.certa]!.rotulo])))];
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}, nível ${NIVEIS_INTERVALOS[nivel].nome.toLowerCase()}`}>
        <Texto claro>{`Você acertou ${certas} de ${perguntas.length}.`}</Texto>
      </Cartao>
      {escaparam.length > 0 && <Cartao titulo="Para ouvir de novo"><Texto>{escaparam.join(' · ')}</Texto></Cartao>}
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota === 100 ? 'Nenhuma escapou. Na próxima, tente cantar a segunda nota antes de responder.' : nota >= 70 ? 'Bom ouvido. Repita outro dia para firmar.' : 'Cante as duas notas em voz alta antes de responder. A voz ajuda o ouvido a medir.'}
      </TicoDiz>
      <DepoisDaPratica tipo="intervalos" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
