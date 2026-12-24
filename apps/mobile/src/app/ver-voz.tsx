import { tr } from '@/lib/idioma';
import { Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { nomeNota } from '@/lib/ensino/avaliacao';
import { GuardarMelodia } from '@/lib/ensino/guardar-melodia';
import { NOTA_MAXIMA, NOTA_MINIMA, nomeComOitava } from '@/lib/ensino/extensao';
import { nomeDoQueSeLeu } from '@/lib/ensino/leitura-no-instrumento';
import { alturaNoQuadro, criarLinha, type Faixa, faixaDaLinha, fraseDaNota, type NotaSegurada, notaSegurada, type Ponto, tracosDaLinha } from '@/lib/ensino/linha-da-voz';
import { MelodiaEscritaNaPauta } from '@/lib/ensino/melodia-escrita';
import { melodiaNaPauta } from '@/lib/ensino/melodia-na-pauta';
import { anotar, MELODIA_VAZIA, tirarUltima } from '@/lib/ensino/melodia-cantada';
import { detectarFrequencia, useEscuta } from '@/lib/ensino/microfone';
import { tocarNota } from '@/lib/ensino/som';
import { TomDaCantada } from '@/lib/ensino/tom-da-cantada';
import { tonsDaMelodia } from '@/lib/ensino/tom-da-melodia';
import { MelodiaNoInstrumento, VerVozNoInstrumento } from '@/lib/ensino/ver-voz-no-instrumento';
import { notaParada } from '@/lib/ensino/voz-no-instrumento';
import { Acao, Aviso, Redondo } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const ALTURA = 240, NOMES = 44, MOSTRA_MS = 6000;
/** O desenho não precisa das 50 leituras por segundo do microfone. */
const DESENHAR_MS = 60;
const DURA_DA_NOTA = 1.5;

/** A afinação de quem canta desenhada na hora. Sem nota, sem login e sem internet. */
export default function TelaVerVoz() {
  const [marcada, setMarcada] = useState(false);
  const [alvo, setAlvo] = useState(57);
  const [ouvindo, setOuvindo] = useState(false);
  const [quadro, setQuadro] = useState<{ pontos: Ponto[]; faixa: Faixa }>(() => ({ pontos: [], faixa: faixaDaLinha([], null) }));
  const [ultima, setUltima] = useState<{ nota: NotaSegurada; alvo?: number } | null>(null);
  /** A última em que a voz parou, para achar no instrumento. */
  const [cantada, setCantada] = useState<number | null>(null);
  const [melodia, setMelodia] = useState(MELODIA_VAZIA);
  const mudoAte = useRef(0);
  const pararNota = useRef<(() => void) | null>(null);
  useEffect(() => () => pararNota.current?.(), []);

  const doAlvo = marcada ? alvo : undefined;
  const ouvirNota = (nota: number) => {
    pararNota.current?.();
    pararNota.current = tocarNota(nota, DURA_DA_NOTA);
    // O microfone desenharia a nota que o próprio app toca.
    mudoAte.current = performance.now() + DURA_DA_NOTA * 1000 + 200;
  };
  const mudarAlvo = (nota: number) => {
    const dentro = Math.max(NOTA_MINIMA, Math.min(NOTA_MAXIMA, nota));
    setAlvo(dentro);
    setUltima(null);
    ouvirNota(dentro);
  };
  const comecar = () => {
    setQuadro({ pontos: [], faixa: faixaDaLinha([], null) });
    setUltima(null);
    setCantada(null);
    setMelodia(MELODIA_VAZIA);
    setOuvindo(true);
  };
  const medir = (pontos: Ponto[]) => {
    const nota = notaSegurada(pontos, doAlvo);
    if (nota) setUltima({ nota, alvo: doAlvo });
  };

  const voz = quadro.pontos.at(-1)?.midi ?? null;
  const temMelodia = !ouvindo && melodia.notas.length > 1;
  const tom = useMemo(() => tonsDaMelodia(melodia.notas)[0]?.cifra, [melodia.notas]);
  const escrita = useMemo(() => melodiaNaPauta(melodia.notas, tom), [melodia.notas, tom]);
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Ver a minha voz'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Cartao titulo={tr('A linha da sua voz')}>
        <Texto>{tr('Cante "ô" e segure. A linha sobe quando a voz sobe e fica reta quando a nota está parada.')}</Texto>
        <Pilulas valor={marcada ? 'marcada' : 'livre'} aoEscolher={(v) => { setMarcada(v === 'marcada'); setUltima(null); }}
          opcoes={[{ valor: 'livre', rotulo: tr('Cantar livre') }, { valor: 'marcada', rotulo: tr('Acertar uma nota') }]} />
        {marcada && (
          <View style={estilos.linha}>
            <Redondo rotulo={tr('Descer a nota marcada')} texto="−" aoTocar={() => mudarAlvo(alvo - 1)} />
            <Text style={estilos.alvo} accessibilityLiveRegion="polite">{nomeComOitava(alvo)}</Text>
            <Redondo rotulo={tr('Subir a nota marcada')} texto="+" aoTocar={() => mudarAlvo(alvo + 1)} />
            <Acao titulo={tr('Ouvir a nota')} aoTocar={() => ouvirNota(alvo)} />
          </View>
        )}
        <Text style={estilos.agora}>{voz === null ? '–' : nomeNota(Math.round(voz))}</Text>
        <Desenho {...quadro} alvo={doAlvo} />
        {ouvindo && (
          <Escuta mudoAte={mudoAte} aoCalar={medir}
            aoLer={(pontos) => {
              setQuadro((q) => ({ pontos, faixa: faixaDaLinha(pontos, q.pontos.some((p) => p.midi !== null) ? q.faixa : null) }));
              const nota = notaParada(pontos);
              if (nota !== null) setCantada(nota);
              setMelodia((m) => anotar(m, pontos));
            }} />
        )}
        {ouvindo ? <Botao secundario titulo={tr('Parar')} onPress={() => { setOuvindo(false); medir(quadro.pontos); }} />
          : <Botao variante="ambar" titulo={quadro.pontos.length ? tr('Cantar de novo') : tr('Ligar o microfone')} onPress={comecar} />}
        {!temMelodia && <VerVozNoInstrumento nota={cantada} aoTocar={ouvirNota} />}
        {marcada && <Texto suave>{tr('A nota marcada vale em qualquer oitava: cante na altura que for boa para você.')}</Texto>}
      </Cartao>
      <View accessibilityLiveRegion="polite">
        {ultima && <TicoDiz humor={ultima.nota.jeito === 'firme' ? 'animado' : 'sorrindo'}>{fraseDaNota(ultima.nota, ultima.alvo)}</TicoDiz>}
      </View>
      {temMelodia && <MelodiaNoInstrumento melodia={melodia} nome={nomeDoQueSeLeu(escrita.linhas.flat())} aoTirarUltima={() => setMelodia(tirarUltima)} />}
      {temMelodia && <MelodiaEscritaNaPauta escrita={escrita} />}
      {temMelodia && <TomDaCantada notas={melodia.notas} />}
      {!ouvindo && <GuardarMelodia atual={temMelodia ? melodia : null} aoAbrir={setMelodia} />}
      <Texto suave>{tr('Ondinhas iguais em volta da nota são vibrato, e isso é bom. O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Texto>
    </Tela>
  );
}

/** Fica montada só enquanto escuta: ao sair, o microfone desliga. */
function Escuta({ mudoAte, aoLer, aoCalar }: { mudoAte: { current: number }; aoLer: (p: Ponto[]) => void; aoCalar: (p: Ponto[]) => void }) {
  const linha = useRef(criarLinha());
  const desenhado = useRef(0);
  const cantava = useRef(false);
  const { ligar, erro } = useEscuta(2048, (buf, taxa, t) => {
    const pontos = linha.current(t, t < mudoAte.current ? null : detectarFrequencia(buf, taxa));
    const canta = pontos.at(-1)!.midi !== null;
    if (cantava.current && !canta) aoCalar(pontos);
    cantava.current = canta;
    if (t - desenhado.current < DESENHAR_MS) return;
    desenhado.current = t;
    aoLer(pontos);
  });
  useEffect(() => { void ligar(); }, [ligar]);
  return erro ? <Aviso>{erro}</Aviso> : null;
}

const mesmaNota = (a: number, b: number) => (a - b) % 12 === 0;

function Desenho({ pontos, faixa, alvo }: { pontos: Ponto[]; faixa: Faixa; alvo?: number }) {
  const [largura, setLargura] = useState(280);
  const passo = ALTURA / (faixa.ate - faixa.de);
  const notas = Array.from({ length: faixa.ate - faixa.de - 1 }, (_, i) => faixa.de + 1 + i);
  const tracos = tracosDaLinha(pontos, faixa, { largura: largura - NOMES - 8, altura: ALTURA, mostraMs: MOSTRA_MS });
  const cantando = pontos.at(-1)?.midi != null;
  const ponta = tracos.at(-1)?.at(-1);
  return (
    <View style={estilos.quadro} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} role="img"
      accessibilityLabel={tr('Desenho da altura da voz nos últimos segundos. Quando você para, o Tico diz como foi a nota.')}>
      <Svg width={largura} height={ALTURA}>
        {notas.map((n) => {
          const y = alturaNoQuadro(n, faixa, ALTURA);
          return alvo !== undefined && mesmaNota(n, alvo)
            ? <Rect key={n} x={NOMES} y={y - passo / 4} width={largura} height={passo / 2} fill={cores.certoClaro} stroke={cores.certo} strokeWidth={1.5} strokeDasharray="6 4" />
            : <Line key={n} x1={NOMES} x2={largura} y1={y} y2={y} stroke={cores.textoSuave} strokeOpacity={0.3} strokeWidth={1} />;
        })}
        {tracos.map((t, i) => (
          <Polyline key={i} points={t.map((p) => `${(p.x + NOMES).toFixed(1)},${p.y.toFixed(1)}`).join(' ')} fill="none" stroke={cores.primariaTexto} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {cantando && ponta && <Circle cx={ponta.x + NOMES} cy={ponta.y} r={7} fill={cores.primariaTexto} />}
      </Svg>
      {notas.map((n) => (
        <Text key={n} style={[estilos.nome, { top: alturaNoQuadro(n, faixa, ALTURA) - 9 }, alvo !== undefined && mesmaNota(n, alvo) && estilos.nomeMarcado]}>{nomeNota(n)}</Text>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  alvo: { minWidth: 60, textAlign: 'center', fontFamily: fontes.titulo, fontSize: 22, color: cores.primariaTexto },
  agora: { fontFamily: fontes.tituloForte, fontSize: 40, color: cores.primariaTexto, textAlign: 'center' },
  quadro: { height: ALTURA, borderRadius: raio.campo, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  nome: { position: 'absolute', left: 8, fontFamily: fontes.textoMedio, fontSize: 12, lineHeight: 18, color: cores.textoSuave },
  nomeMarcado: { fontFamily: fontes.textoForte, color: cores.texto },
});
