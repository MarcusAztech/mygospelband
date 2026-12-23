import type { Solo } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { notaDaCorda } from '@/lib/ensino/avaliacao';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import type { Instante, Vista } from '@/lib/solo/cena';
import { EM_3D, Guitarra } from '@/lib/solo/guitarra';
import { notaEm } from '@/lib/solo/mao';
import { SuaVez } from '@/lib/solo/sua-vez';
import { Tablatura } from '@/lib/solo/tablatura';
import { dizerNota } from '@/lib/solo/textos';
import { type Ajustes, TIMBRES } from '@/lib/solo/timbre';
import { criarTocador } from '@/lib/solo/tocador';
import { CartaoTimbre } from '@/lib/solo/cartao-timbre';
import { espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

export default function TelaSolo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const solo = useQuery({ queryKey: ['solo', id], queryFn: () => api.solo(id), staleTime: Infinity });
  return (
    <Tela larga>
      <Stack.Screen options={{ headerShown: true, title: solo.data?.titulo ?? 'Solo', headerLeft: () => <BotaoVoltar para="/solos" /> }} />
      {solo.isPending && <ActivityIndicator />}
      {solo.isError && (
        <>
          <Aviso>{`Não consegui abrir o solo. ${solo.error.message}`}</Aviso>
          <Botao secundario titulo="Tentar de novo" onPress={() => solo.refetch()} />
        </>
      )}
      {solo.data && <Palco key={id} solo={solo.data} />}
    </Tela>
  );
}

const VELOCIDADES = [{ valor: '0.5', rotulo: '50%' }, { valor: '0.75', rotulo: '75%' }, { valor: '1', rotulo: '100%' }];
const VISTAS: { valor: Vista; rotulo: string }[] = [{ valor: 'perto', rotulo: 'De perto' }, { valor: 'cima', rotulo: 'De cima' }, { valor: 'inteira', rotulo: 'Guitarra inteira' }];
type Modo = 'ouvir' | 'vez';
type Estado = 'parado' | 'preparando' | 'tocando';
/** Um fio depois do ataque: a mão já está na casa. */
const NA_NOTA = 0.001;

function Palco({ solo }: { solo: Solo }) {
  const [modo, setModo] = useState<Modo>('ouvir');
  const [estado, setEstado] = useState<Estado>('parado');
  const [velocidade, setVelocidade] = useState('1');
  /** Nulo é o solo inteiro. */
  const [parte, setParte] = useState<number | null>(null);
  const [repetir, setRepetir] = useState(false);
  const [vista, setVista] = useState<Vista>('perto');
  const [maos, setMaos] = useState(true);
  const [semSom, setSemSom] = useState(false);
  const [ajustes, setAjustes] = useState<Ajustes>({ ...TIMBRES[solo.timbre].ajustes, base: 0.4 });
  const [tocador] = useState(() => criarTocador(solo, ajustes));
  useEffect(() => () => tocador.fechar(), [tocador]);

  const trecho = parte === null ? { de: 0, ate: solo.partes.at(-1)!.ate } : solo.partes[parte]!;
  /** Onde a mão espera quando nada toca. */
  const espera = useRef(NA_NOTA);
  const porPulso = 60 / (solo.pulsosPorMinuto * Number(velocidade));
  const instante = useCallback((): Instante => {
    const onde = tocador.onde();
    return { pulso: onde ?? espera.current, andando: onde !== null, segundosPorPulso: porPulso };
  }, [tocador, porPulso]);
  const pulso = useCallback(() => tocador.onde() ?? espera.current, [tocador]);

  const comecoDo = (de: number) => (solo.notas.find((n) => n.em >= de)?.em ?? de) + NA_NOTA;
  const parar = () => { tocador.parar(); setEstado('parado'); };
  /** Mudou o que se toca: para e leva a mão ao começo. */
  const recomecar = (p: number | null) => { parar(); espera.current = comecoDo(p === null ? 0 : solo.partes[p]!.de); };
  const tocar = async () => {
    setEstado('preparando');
    espera.current = comecoDo(trecho.de);
    const deu = await tocador.tocar({ de: trecho.de, ate: trecho.ate, repetir }, Number(velocidade), () => setEstado('parado'));
    setSemSom(!deu);
    setEstado((e) => (e !== 'preparando' ? e : deu ? 'tocando' : 'parado'));
  };

  // Quem escuta os toques na guitarra muda com o modo; no "Sua vez" eles também respondem.
  const aoResponder = useRef<((midi: number) => void) | null>(null);
  const tocarCasa = (corda: number, casa: number) => {
    const midi = notaDaCorda(solo.afinacao, corda, casa);
    tocador.nota(midi);
    aoResponder.current?.(midi);
  };

  return (
    <>
      <Pilulas<Modo> opcoes={[{ valor: 'ouvir', rotulo: 'Ver e ouvir' }, { valor: 'vez', rotulo: 'Sua vez' }]} valor={modo}
        aoEscolher={(m) => { recomecar(parte); setModo(m); }} />
      {(EM_3D || modo === 'ouvir') && <Guitarra solo={solo} instante={instante} vista={vista} maos={maos} aoTocar={tocarCasa} />}
      <Tablatura solo={solo} pulso={pulso} />
      {modo === 'ouvir' && <NotaDeAgora solo={solo} pulso={pulso} />}

      <Pilulas opcoes={[{ valor: 'tudo', rotulo: 'Solo inteiro' }, ...solo.partes.map((p, i) => ({ valor: String(i), rotulo: p.nome }))]} valor={parte === null ? 'tudo' : String(parte)}
        aoEscolher={(v) => { const p = v === 'tudo' ? null : Number(v); setParte(p); recomecar(p); }} />

      {modo === 'ouvir' ? (
        <>
          <Botao variante="ambar" titulo={estado === 'tocando' ? 'Parar' : estado === 'preparando' ? 'Preparando o som' : 'Tocar'} carregando={estado === 'preparando'}
            onPress={() => { if (estado === 'tocando') parar(); else void tocar(); }} />
          {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para ouvir.</Aviso>}
          <View style={{ gap: espaco.p }}>
            <Texto forte>Velocidade</Texto>
            <Pilulas opcoes={VELOCIDADES} valor={velocidade} aoEscolher={(v) => { parar(); setVelocidade(v); }} />
            <Texto suave>Mais devagar, o tom continua o mesmo.</Texto>
            <Pilulas opcoes={[{ valor: 'sim', rotulo: 'Repetir sem parar' }]} valor={repetir ? 'sim' : null} aoEscolher={() => { parar(); setRepetir(!repetir); }} />
          </View>
        </>
      ) : (
        <SuaVez key={String(parte)} solo={solo} parte={parte} tocador={tocador} aoResponder={aoResponder} aoTocar={tocarCasa}
          aoMudarNota={(em) => { espera.current = em + NA_NOTA; }} />
      )}

      {EM_3D && (
        <Cartao titulo="Câmera">
          <Pilulas opcoes={VISTAS} valor={vista} aoEscolher={setVista} />
          <Pilulas opcoes={[{ valor: 'sim', rotulo: 'Mostrar as mãos' }]} valor={maos ? 'sim' : null} aoEscolher={() => setMaos(!maos)} />
          <Texto suave>Arraste de lado para girar. Toque numa casa para ouvir a nota dela.</Texto>
        </Cartao>
      )}
      {tocador.comTimbre && <CartaoTimbre ajustes={ajustes} aoMudar={(a) => { setAjustes(a); tocador.ajustar(a); }} />}
      <Texto suave>{solo.credito}</Texto>
    </>
  );
}

/** O que a mão está fazendo, em palavras. Só redesenha quando a nota muda. */
function NotaDeAgora({ solo, pulso }: { solo: Solo; pulso: () => number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const relogio = setInterval(() => setI(Math.max(0, notaEm(solo.notas, pulso()))), 60);
    return () => clearInterval(relogio);
  }, [solo, pulso]);
  const texto = useMemo(() => dizerNota(solo.notas[i]!, solo.notas[i - 1]), [solo, i]);
  return <Texto forte>{texto[0]!.toUpperCase() + texto.slice(1)}</Texto>;
}
