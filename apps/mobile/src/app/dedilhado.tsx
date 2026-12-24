import { tr } from '@/lib/idioma';
import type { DesenhoDeDedilhado, SequenciaDeDedilhado, TreinoDeDedilhado } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { exercicioDoDedilhado, falarDesenho, nomeNosAcordes, notaDaVez, quadroDoDedilhado } from '@/lib/ensino/dedilhado';
import { cordasDaMao } from '@/lib/ensino/em-3d/dedilha';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { BotoesDeOuvir, useOuvirQuadro } from '@/lib/ensino/ouvir-quadro';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarNota } from '@/lib/ensino/som';
import { Aviso } from '@/lib/musicas/campos-musica';
import { NoViolao } from '@/lib/musicas/ver-acorde';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };

/** Dedilhado: escolher os acordes e o desenho da mão direita, ouvir e tocar com correção. */
export default function TelaDedilhado() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const treino = useQuery({ queryKey: ['dedilhado', token, musicaId, cultoId], queryFn: () => api.dedilhado(token!, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Dedilhado'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Dedilhado')}>
          <Texto>{tr('Entre com seu e-mail para treinar com os acordes das músicas da sua igreja.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && treino.isPending && <ActivityIndicator />}
      {treino.isError && !treino.data && (
        <>
          <Aviso>{tr('Não consegui carregar o treino. {0}', treino.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => treino.refetch()} />
        </>
      )}
      {treino.data && <Escolher treino={treino.data} />}
    </Tela>
  );
}

function Escolher({ treino: { desenhos, sequencias } }: { treino: TreinoDeDedilhado }) {
  const [qual, setQual] = useState(0);
  // Sem escolha, vale o desenho que cai bem no compasso da música.
  const [escolhido, setEscolhido] = useState<string>();
  const [praticando, setPraticando] = useState(false);
  const [naMao, setNaMao] = useState<string>();
  const sequencia = sequencias[qual]!;
  const desenho = desenhos.find((d) => d.id === (escolhido ?? sequencia.desenho)) ?? desenhos[0]!;
  const { acordes } = sequencia;
  const quadro = useMemo(() => quadroDoDedilhado(desenho, acordes), [desenho, acordes]);
  const nome = useMemo(() => nomeNosAcordes(acordes), [acordes]);
  const som = useOuvirQuadro(quadro);
  const vez = som.agora?.vez;
  const daVez = vez === undefined ? null : notaDaVez(desenho, acordes, vez);
  // Ouvindo, o desenho segue a música; parado, fica no acorde que a pessoa escolheu.
  const mostrado = daVez?.acorde ?? acordes.find((a) => a.nome === naMao) ?? acordes[0]!;

  if (praticando) return <Praticar sequencia={sequencia} desenho={desenho} aoVoltar={() => setPraticando(false)} />;
  return (
    <>
      <TicoDiz humor="sorrindo">{tr('Faça o acorde inteiro e deixe a mão parada. Só os dedos da outra mão mexem.')}</TicoDiz>
      <Cartao titulo={tr('Quais acordes?')}>
        <Pilulas opcoes={sequencias.map((s, i) => ({ valor: String(i), rotulo: `${s.musica ? `${s.musica} · ` : ''}${s.acordes.map((a) => a.nome).join(' ')}` }))}
          valor={String(qual)} aoEscolher={(v) => { som.recomecar(); setNaMao(undefined); setQual(Number(v)); setEscolhido(undefined); }} />
        {sequencia.musica && <Texto suave>{tr('São acordes seguidos da música, em forma simples. O dedilhado é de estudo, não o da gravação.')}</Texto>}
      </Cartao>
      <Cartao titulo={tr('Qual desenho?')}>
        <Pilulas opcoes={desenhos.map((d) => ({ valor: d.id, rotulo: d.nome }))} valor={desenho.id} aoEscolher={(v) => { som.recomecar(); setEscolhido(v); }} />
        <Texto>{desenho.explica}</Texto>
        <Texto forte>{tr('Ordem: {0}.', falarDesenho(desenho.dedos))}</Texto>
        <Texto suave>{tr('O polegar toca a corda mais grossa do acorde. O indicador fica na 3ª corda, o médio na 2ª e o anelar na 1ª.')}</Texto>
        <Botao titulo={tr('Praticar')} onPress={() => { som.recomecar(); setPraticando(true); }} />
      </Cartao>
      <Cartao titulo={tr('Veja e ouça')}>
        <Pilulas opcoes={[...new Set(acordes.map((a) => a.nome))].map((n) => ({ valor: n, rotulo: n }))} valor={mostrado.nome} aoEscolher={(n) => { som.parar(); setNaMao(n); }} />
        <Texto forte>{daVez?.frase ?? tr('Ao ouvir, acompanhe aqui a corda e o dedo da vez.')}</Texto>
        <BotoesDeOuvir quadro={quadro} titulo={tr('Ouvir como fica')} som={som} />
        <NoViolao forma={mostrado.casas} aoTocar={tocar} nome={nome} soou={daVez ? `${som.soou} ${vez}` : ''} soando={daVez?.onde} outraMao={{ jeito: 'dedilha', cordas: cordasDaMao(mostrado.casas), vez: daVez?.dedo ?? null }} />
      </Cartao>
    </>
  );
}

function Praticar({ sequencia, desenho, aoVoltar }: { sequencia: SequenciaDeDedilhado; desenho: DesenhoDeDedilhado; aoVoltar: () => void }) {
  const ex = useMemo(() => exercicioDoDedilhado(desenho, sequencia.acordes), [desenho, sequencia]);
  const nome = useMemo(() => nomeNosAcordes(sequencia.acordes), [sequencia]);
  const guardar = useGuardarPratica('dedilhado');
  const { mutate } = guardar;
  const terminar = useCallback((nota: number) => mutate(nota), [mutate]);
  return (
    <Cartao titulo={`${desenho.nome}${sequencia.musica ? `, ${sequencia.musica}` : ''}`}>
      <Texto>{ex.instrucao}</Texto>
      <ExercicioNaTela ex={ex} aoTerminar={terminar} aoAparelho={nada} nome={nome} />
      {guardar.variables !== undefined && !guardar.isIdle && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{tr('Nota {0}. {1}', guardar.variables, guardar.variables >= 90 ? tr('Agora deixe cada nota soar até a próxima.') : guardar.variables >= 70 ? tr('Bom caminho. Repita até o dedo achar a corda sozinho.') : tr('Vá mais devagar. Confira o acorde antes de cada volta.'))}</Texto>
          <DepoisDaPratica tipo="dedilhado" guardar={guardar} />
        </View>
      )}
      <Botao secundario titulo={tr('Escolher outro')} onPress={aoVoltar} />
    </Cartao>
  );
}
