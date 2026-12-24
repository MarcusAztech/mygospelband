import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaTonica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { acertou, NIVEIS_TONICA, notaDoTom, type TomDito } from '@/lib/ensino/achar-tom';
import { CartaoTom } from '@/lib/ensino/cartao-tom';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Seis melodias: alguém começa a cantar sem avisar e a pessoa descobre o tom. */
export default function TelaAcharTom() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['tonica', token, vez, nivel], queryFn: () => api.rodadaTonica(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Achar o tom'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Achar o tom')}>
          <Texto>{tr('Entre com seu e-mail para o treino seguir o seu nível.')}</Texto>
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

function Rodada({ rodada: { nivel, perguntaModo, perguntas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaTonica; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [ditos, setDitos] = useState<TomDito[]>([]);
  const guardar = useGuardarPratica('tonica', nivel);
  const acertos = perguntas.map((p, i) => !!ditos[i] && acertou(p, ditos[i]));
  const nota = notaDoTom(acertos);
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const p = perguntas[etapa];
  if (p) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={perguntas.length} />
        {etapa === 0 && ditos.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_TONICA[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_TONICA[nivel].explica)}</Texto>
          </View>
        )}
        {etapa === 0 && (
          <TicoDiz humor="sorrindo">
            {tr('Alguém puxou um cântico e ninguém disse o tom. Cantarole até a melodia sossegar: a nota em que ela sossega é o nome do tom.')}
          </TicoDiz>
        )}
        <CartaoTom key={etapa} p={p} perguntaModo={perguntaModo} etapa={etapa} total={perguntas.length} dito={ditos[etapa] ?? null}
          aoResponder={(t) => setDitos([...ditos, t])} aoAvancar={avancar} />
      </>
    );
  }
  const escaparam = perguntas.filter((_, i) => !acertos[i]).map((x) => x.tomFalado);
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_TONICA[nivel].nome.toLowerCase())}>
        <Texto claro>{tr('Você achou {0} de {1} tons.', acertos.filter(Boolean).length, perguntas.length)}</Texto>
      </Cartao>
      {escaparam.length > 0 && <Cartao titulo={tr('Os que escaparam')}><Texto>{escaparam.join(' · ')}</Texto></Cartao>}
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 70 ? tr('No culto é igual: ache a nota bem baixinho, confira com o acorde e só depois entre com a banda.') : tr('Vá devagar: toque uma nota e cantarole a melodia por cima. Se ela quiser andar, ainda não é a casa.')}
      </TicoDiz>
      <DepoisDaPratica tipo="tonica" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
