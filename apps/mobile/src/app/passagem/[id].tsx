import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AvisoDoAtraso } from '@/lib/ensino/ajuste-do-som';
import { AreaDeBater } from '@/lib/ensino/area-de-bater';
import { atrasoDoSom } from '@/lib/ensino/atraso-do-som';
import { acordeQueLeva, avaliarPassagem, fraseDeFirmar, type LadoDaPassagem, montarPassagem, passagemDoCulto, type ResultadoDaPassagem, somDaPassagem } from '@/lib/ensino/passagem';
import { tocarSons } from '@/lib/ensino/som';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { passagem } from '@/lib/tom';
import { BotaoVoltar } from '@/lib/voltar';

/** Treinar a emenda: o fim de uma música e o começo da próxima, sem parar. */
export default function TelaPassagem() {
  const { id: cultoId, igrejaId, ordem } = useLocalSearchParams<{ id: string; igrejaId: string; ordem: string }>();
  const { token } = useSessao();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === cultoId);
  const lados = culto && passagemDoCulto(culto.repertorio, Number(ordem));
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Treinar a passagem', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo="Treinar a passagem"><Texto>Entre com seu e-mail para ver o repertório do culto.</Texto></Cartao>}
      {!!token && cultos.isPending && <ActivityIndicator />}
      {cultos.isError && <Aviso>Não consegui carregar o culto.</Aviso>}
      {cultos.data && !lados && <Cartao><Texto>Não há passagem para treinar aqui. As duas músicas precisam estar no repertório e ter andamento no cadastro.</Texto></Cartao>}
      {lados && <Treino de={lados.de} para={lados.para} />}
    </Tela>
  );
}

const resumo = ({ tom, bpm, compasso }: LadoDaPassagem) => [tom, `${bpm} BPM`, compasso].filter(Boolean).join(' · ');
const ANTES_MS = 600;

type Fase = 'parado' | 'ouvindo' | 'batendo';

function Treino({ de, para }: { de: LadoDaPassagem; para: LadoDaPassagem }) {
  const router = useRouter();
  const [fase, setFase] = useState<Fase>('parado');
  /** Em qual batida está, no índice da passagem. Nulo antes da primeira. */
  const [onde, setOnde] = useState<number | null>(null);
  const [feito, setFeito] = useState<ResultadoDaPassagem | null>(null);
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const calar = useRef<(() => void) | null>(null);
  const pulsos = montarPassagem(de, para);
  const leva = acordeQueLeva(de.tom, para.tom);

  const limpar = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; calar.current?.(); calar.current = null; }, []);
  useEffect(() => limpar, [limpar]);
  const bater = useCallback(() => { toques.current.push(performance.now()); }, []);

  const comecar = (qual: 'ouvindo' | 'batendo') => {
    limpar();
    calar.current = tocarSons(somDaPassagem(de, para, pulsos, qual === 'ouvindo').map((s) => ({ ...s, em: s.em + ANTES_MS / 1000 })));
    if (!calar.current) return setSemSom(true);
    // Quando a pessoa ouve, e não quando o app manda tocar.
    const ouvido = ANTES_MS + atrasoDoSom();
    const inicio = performance.now() + ouvido;
    toques.current = [];
    setOnde(null);
    setFeito(null);
    setFase(qual);
    pulsos.forEach((p, i) => timers.current.push(setTimeout(() => setOnde(i), ouvido + p.em)));
    timers.current.push(setTimeout(() => {
      limpar();
      setFase('parado');
      if (qual === 'batendo') setFeito(avaliarPassagem(de, para, pulsos, inicio, toques.current));
    }, ouvido + pulsos.at(-1)!.em + 60_000 / para.bpm));
  };

  if (fase !== 'parado') {
    const p = onde === null ? null : pulsos[onde]!;
    // Sem clique, a tela também não marca o tempo.
    const sozinho = fase === 'batendo' && p !== null && !p.som;
    const doLado = p ? pulsos.slice(0, onde! + 1).filter((x) => x.lado === p.lado) : [];
    const tempo = doLado.length - doLado.findLastIndex((x) => x.forte);
    return (
      <Cartao titulo={p?.lado === 'para' ? para.titulo : de.titulo}>
        <AreaDeBater sinal={sozinho ? '🤫' : p ? String(tempo) : '👂'} aoBater={fase === 'batendo' ? bater : undefined}
          texto={!p ? 'Prepare' : sozinho ? 'Já é a próxima: siga sem o clique' : p.lado === 'de' ? `Ainda a primeira, a ${de.bpm}` : `A segunda, a ${para.bpm}`} />
        {fase === 'batendo' && <Texto suave>Toque aqui ou na barra de espaço, uma vez por tempo, do começo ao fim.</Texto>}
        <Botao secundario titulo="Parar" onPress={() => { limpar(); setFase('parado'); }} />
      </Cartao>
    );
  }
  return (
    <>
      {feito && (
        <>
          <Cartao destaque titulo={`Nota ${feito.nota}`}><Texto claro>{fraseDeFirmar(feito.firmou)}</Texto></Cartao>
          <TicoDiz humor={feito.nota >= 70 ? 'animado' : 'desconfiado'}>{feito.retorno}</TicoDiz>
        </>
      )}
      <Cartao titulo="O que muda">
        <Texto forte>{de.titulo}</Texto>
        <Texto suave>{resumo(de)}</Texto>
        <Texto forte>{para.titulo}</Texto>
        <Texto suave>{resumo(para)}</Texto>
        <Texto>{oQueMuda(de, para)}</Texto>
        {leva && <Texto>{`Para preparar o ouvido da igreja, o acorde ${leva} leva para ${para.tom}. Combine com a banda.`}</Texto>}
      </Cartao>
      <Cartao titulo={feito ? 'Mais uma vez' : 'Bata a passagem'}>
        <Texto>Dois compassos da primeira música, e a segunda entra direto. O primeiro compasso dela vem sem clique: é com você.</Texto>
        {semSom && <Aviso>Este aparelho não toca o clique aqui. Abra o app no navegador para fazer este treino.</Aviso>}
        <AvisoDoAtraso />
        <Botao titulo={feito ? 'Tentar de novo' : 'Começar'} onPress={() => comecar('batendo')} />
        <Botao secundario titulo="Só ouvir a passagem" onPress={() => comecar('ouvindo')} />
        <Texto suave>É um treino livre: a nota aparece só para você e não fica guardada.</Texto>
      </Cartao>
      {feito && router.canGoBack() && <Botao secundario titulo="Voltar para o ensaio" onPress={() => router.back()} />}
    </>
  );
}

function oQueMuda(de: LadoDaPassagem, para: LadoDaPassagem): string {
  const tom = passagem(de.tom, para.tom);
  const andamento = de.bpm === para.bpm ? 'mesmo andamento' : `${para.bpm > de.bpm ? 'acelera' : 'segura'} de ${de.bpm} para ${para.bpm} BPM`;
  const compasso = de.compasso === para.compasso ? null : `o compasso vai de ${de.compasso} para ${para.compasso}`;
  const frase = [tom, andamento, compasso].filter(Boolean).join(', ');
  return `${frase[0]!.toUpperCase()}${frase.slice(1)}.`;
}
