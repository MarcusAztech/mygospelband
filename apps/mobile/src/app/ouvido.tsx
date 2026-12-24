import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaOuvido } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcordeAndando } from '@/lib/ensino/acorde-andando';
import { CartaoPergunta } from '@/lib/ensino/cartao-pergunta';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarAcordes } from '@/lib/ensino/som';
import { NIVEIS_OUVIDO, notaDaRodada, paraRevisar, partitura } from '@/lib/ensino/treino-ouvido';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Treino de ouvido: oito perguntas com os acordes das músicas dos cultos. */
export default function TelaOuvido() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['ouvido', token, vez, nivel], queryFn: () => api.rodadaOuvido(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Treino de ouvido'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Treino de ouvido')}>
          <Texto>{tr('Entre com seu e-mail para treinar com as músicas da sua igreja.')}</Texto>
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

function Rodada({ rodada: { nivel, perguntas, musicas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaOuvido; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [respostas, setRespostas] = useState<number[]>([]);
  const guardar = useGuardarPratica('ouvido', nivel);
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
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_OUVIDO[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_OUVIDO[nivel].explica)}</Texto>
          </View>
        )}
        {etapa === 0 && (
          <TicoDiz humor="sorrindo">
            {musicas.length ? tr('Separei acordes das músicas dos seus cultos. Use fone, se tiver.') : tr('Quando a sua igreja montar o repertório de um culto, eu uso as músicas dela. Use fone, se tiver.')}
          </TicoDiz>
        )}
        <CartaoPergunta key={etapa} p={p} tocarOpcao={(opcao) => tocarAcordes(partitura(p, opcao))} etapa={etapa} total={perguntas.length}
          resposta={respostas[etapa] ?? null}
          aoResponder={(r) => setRespostas([...respostas, r])} aoAvancar={avancar}
          depois={p.tipo === 'acorde' && lerAcorde(p.opcoes[p.certa]!.rotulo) && <AcordeAndando acorde={p.opcoes[p.certa]!.rotulo} tocando={false} />} />
      </>
    );
  }
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_OUVIDO[nivel].nome.toLowerCase())}>
        {paraRevisar(perguntas, respostas).map((r) => <Texto claro key={r.rotulo}>{tr('{0}: {1} de {2}', r.rotulo, r.certas, r.total)}</Texto>)}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota === 100 ? tr('Ouvido afinado. Na próxima, feche os olhos.') : nota >= 70 ? tr('Bom ouvido. Repita outro dia para firmar.') : tr('Ouvido se treina igual a dedo: um pouco por dia. Eu também comecei só fazendo tique.')}
      </TicoDiz>
      <DepoisDaPratica tipo="ouvido" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
