import type { DesenhoDeDedilhado, SequenciaDeDedilhado, TreinoDeDedilhado } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { notaDaCorda } from '@/lib/ensino/avaliacao';
import { exercicioDoDedilhado, falarDesenho, nomeNosAcordes } from '@/lib/ensino/dedilhado';
import { sonsDaEscala } from '@/lib/ensino/escalas';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { FormaDoAcorde } from '@/lib/ensino/forma-do-acorde';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarSons } from '@/lib/ensino/som';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const nada = () => undefined;

/** Dedilhado: escolher os acordes e o desenho da mão direita, ouvir e tocar com correção. */
export default function TelaDedilhado() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const treino = useQuery({ queryKey: ['dedilhado', token, musicaId, cultoId], queryFn: () => api.dedilhado(token!, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Dedilhado', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Dedilhado">
          <Texto>Entre com seu e-mail para treinar com os acordes das músicas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && treino.isPending && <ActivityIndicator />}
      {treino.isError && !treino.data && (
        <>
          <Aviso>{`Não consegui carregar o treino. ${treino.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => treino.refetch()} />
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
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const sequencia = sequencias[qual]!;
  const desenho = desenhos.find((d) => d.id === (escolhido ?? sequencia.desenho)) ?? desenhos[0]!;
  const calar = () => { parar.current?.(); parar.current = null; };
  const ouvir = () => {
    calar();
    const { afinacao, notas } = exercicioDoDedilhado(desenho, sequencia.acordes);
    parar.current = tocarSons(sonsDaEscala(notas.map((n) => notaDaCorda(afinacao, n.corda, n.casa))));
    setSemSom(!parar.current);
  };

  if (praticando) return <Praticar sequencia={sequencia} desenho={desenho} aoVoltar={() => setPraticando(false)} />;
  return (
    <>
      <TicoDiz humor="sorrindo">Faça o acorde inteiro e deixe a mão parada. Só os dedos da outra mão mexem.</TicoDiz>
      <Cartao titulo="Quais acordes?">
        <Pilulas opcoes={sequencias.map((s, i) => ({ valor: String(i), rotulo: `${s.musica ? `${s.musica} · ` : ''}${s.acordes.map((a) => a.nome).join(' ')}` }))}
          valor={String(qual)} aoEscolher={(v) => { calar(); setQual(Number(v)); setEscolhido(undefined); }} />
        {sequencia.musica && <Texto suave>São acordes seguidos da música, em forma simples. O dedilhado é de estudo, não o da gravação.</Texto>}
      </Cartao>
      <Cartao titulo="Qual desenho?">
        <Pilulas opcoes={desenhos.map((d) => ({ valor: d.id, rotulo: d.nome }))} valor={desenho.id} aoEscolher={(v) => { calar(); setEscolhido(v); }} />
        <Texto>{desenho.explica}</Texto>
        <Texto forte>{`Ordem: ${falarDesenho(desenho.dedos)}.`}</Texto>
        <Texto suave>O polegar toca a corda mais grossa do acorde. O indicador fica na 3ª corda, o médio na 2ª e o anelar na 1ª.</Texto>
        {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
        <Botao titulo="Praticar" onPress={() => { calar(); setPraticando(true); }} />
        <Botao secundario titulo="Ouvir como fica" onPress={ouvir} />
      </Cartao>
      <Cartao titulo="Os acordes no braço">
        {sequencia.acordes.filter((a, i, todos) => todos.findIndex((b) => b.nome === a.nome) === i).map((a) => <FormaDoAcorde key={a.nome} acorde={a} />)}
        <Texto suave>A corda mais fina fica em cima. O ✕ marca a corda que não se toca.</Texto>
        <VirarBraco />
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
          <Texto forte>{`Nota ${guardar.variables}. ${guardar.variables >= 90 ? 'Agora deixe cada nota soar até a próxima.' : guardar.variables >= 70 ? 'Bom caminho. Repita até o dedo achar a corda sozinho.' : 'Vá mais devagar. Confira o acorde antes de cada volta.'}`}</Texto>
          <DepoisDaPratica tipo="dedilhado" guardar={guardar} />
        </View>
      )}
      <Botao secundario titulo="Escolher outro" onPress={aoVoltar} />
    </Cartao>
  );
}
