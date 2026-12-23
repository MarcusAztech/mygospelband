import type { FraseEmNumeros, NivelOuvido, RodadaNumeros } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { ExercicioCanto } from '@/lib/ensino/exercicios';
import { notaDoRitmo as media } from '@/lib/ensino/ler-ritmo';
import { exercicioDosNumeros, nomeNaFrase, NIVEIS_NUMEROS, situarFrase, sonsDaFrase } from '@/lib/ensino/numeros';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarSons } from '@/lib/ensino/som';
import { CantoNoInstrumento } from '@/lib/ensino/ver-voz-no-instrumento';
import { vozAguda } from '@/lib/ensino/voz';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Quatro frases escritas em números: o app toca só o acorde da casa e a pessoa acha o resto. */
export default function TelaCantarNumeros() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['numeros', token, vez, nivel, musicaId, cultoId], queryFn: () => api.rodadaNumeros(token!, nivel, { musicaId, cultoId }), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Cantar pelo número', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Cantar pelo número">
          <Texto>Entre com seu e-mail para o treino seguir o seu nível e a sua voz.</Texto>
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

function Rodada({ rodada: { nivel, medida, frases }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaNumeros; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const router = useRouter();
  /** Nulo: frase pulada, que não entra na média. */
  const [notas, setNotas] = useState<(number | null)[]>([]);
  const guardar = useGuardarPratica('numeros', nivel);
  const etapa = notas.length;
  const nota = media(notas);
  const avancar = (n: number | null) => {
    const todas = [...notas, n];
    setNotas(todas);
    const final = media(todas);
    if (todas.length === frases.length && final !== null) guardar.mutate(final);
  };

  const frase = frases[etapa];
  if (frase) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={frases.length} />
        {etapa === 0 && (
          <>
            <View style={{ gap: espaco.p }}>
              <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_NUMEROS[n].nome }))} valor={String(nivel)}
                aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
              <Texto suave>{`${NIVEIS_NUMEROS[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
            </View>
            <TicoDiz humor="sorrindo">
              O 1 é a casa do tom, e cada número é um degrau da escala. Eu toco só a casa. As outras notas você acha.
            </TicoDiz>
          </>
        )}
        <CartaoFrase key={frase.id} frase={frase} medida={medida} titulo={`Frase ${etapa + 1} de ${frases.length}`} ultima={etapa + 1 === frases.length} aoAvancar={avancar} />
        {etapa === 0 && !medida && (
          <Cartao titulo="Alto ou baixo demais?">
            <Texto suave>Meça a sua voz e as frases vêm na altura dela.</Texto>
            <Botao secundario titulo="Medir a minha voz" onPress={() => router.push('/minha-voz')} />
          </Cartao>
        )}
      </>
    );
  }
  return (
    <>
      <Cartao destaque titulo={nota === null ? 'Rodada sem nota' : `Nota ${nota}, nível ${NIVEIS_NUMEROS[nivel].nome.toLowerCase()}`}>
        <Texto claro>{nota === null ? 'Você pulou as quatro frases, então não guardei nada.' : `Você cantou ${notas.filter((n) => n !== null).length} de ${frases.length} frases.`}</Texto>
      </Cartao>
      <TicoDiz humor={nota !== null && nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota !== null && nota >= 70 ? 'Agora leve para o culto: cante o 1 bem baixinho e ache a sua primeira nota a partir dele.'
          : 'Volte sempre para o 1. Cante a casa, suba até o número e confira. Com o tempo o caminho fica curto.'}
      </TicoDiz>
      <DepoisDaPratica tipo="numeros" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}

function CartaoFrase({ frase, medida, titulo, ultima, aoAvancar }: {
  frase: FraseEmNumeros; medida: boolean; titulo: string; ultima: boolean; aoAvancar: (nota: number | null) => void;
}) {
  // Vale a primeira vez em que o microfone ouviu: depois dela a pessoa pode escutar a frase, e aí já não é achar sozinha.
  const [nota, setNota] = useState<number | null>(null);
  const [semSom, setSemSom] = useState(false);
  const [vendo, setVendo] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  // O exercício guarda as amostras por referência: não pode ganhar uma frase nova a cada desenho.
  const ex = useMemo(() => exercicioDosNumeros(frase), [frase]);
  const ouvir = () => {
    parar.current?.();
    parar.current = tocarSons(sonsDaFrase(frase, !medida && vozAguda()));
    setSemSom(!parar.current);
  };
  return (
    <Cartao titulo={titulo}>
      <Texto suave>{situarFrase(frase)}</Texto>
      <ExercicioCanto ex={ex} pelosNumeros={frase} alturaReal={medida} aoAparelho={() => parar.current?.()}
        aoTerminar={(n) => { if (n > 0) setNota((antes) => antes ?? n); }} />
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para ouvir e cantar.</Aviso>}
      {nota === null ? <Botao secundario titulo="Pular esta frase" onPress={() => aoAvancar(null)} /> : (
        <>
          <Texto forte>{`Vale a primeira tentativa: nota ${nota}.`}</Texto>
          <Botao secundario titulo="Ouvir como é a frase" onPress={ouvir} />
          {vendo ? <CantoNoInstrumento notas={frase.notas} nome={nomeNaFrase(frase)} titulo="Ouvir a frase no instrumento" />
            : <Botao secundario titulo="Ver a frase no instrumento" onPress={() => setVendo(true)} />}
          <Botao titulo={ultima ? 'Ver a nota da rodada' : 'Próxima frase'} onPress={() => aoAvancar(nota)} />
        </>
      )}
    </Cartao>
  );
}
