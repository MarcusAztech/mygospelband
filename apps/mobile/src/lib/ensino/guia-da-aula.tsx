import { tr } from '@/lib/idioma';
import type { FiguraDaAula, PassoDaExplicacao } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, type ScrollViewInstance, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { nomeNota } from './avaliacao';
import { escalaMaior, passoDaEscala, PASSOS_DA_ESCALA, SALTOS_DA_MAIOR, type Lado } from './mao-no-piano';
import { OuvirTexto } from './ouvir-texto';
import { COR_DA_VEZ, Mao, PianoDesenhado } from './piano-desenhado';
import { tocarNota } from './som';
import { ehPreta } from './teclas';

/* A explicação antes de praticar: um passo por vez, com o desenho em que se pode mexer. */

const DO_CENTRAL = 60;
const tocar = (nota: number) => { tocarNota(nota, 1); };

export function GuiaDaAula({ passos, aoTerminar }: { passos: PassoDaExplicacao[]; aoTerminar: () => void }) {
  const [em, setEm] = useState(0);
  const passo = passos[em]!;
  const ultimo = em === passos.length - 1;
  return (
    <>
      <Cartao titulo={passo.titulo}>
        <Texto suave>{tr('Entenda: {0} de {1}', em + 1, passos.length)}</Texto>
        <Texto>{passo.texto}</Texto>
        <Figura key={em} figura={passo.figura} />
      </Cartao>
      <OuvirTexto key={`ouvir-${em}`} partes={[passo.titulo, passo.texto]} />
      <Botao titulo={ultimo ? tr('Entendi, quero praticar') : tr('Continuar')} onPress={() => (ultimo ? aoTerminar() : setEm(em + 1))} />
      {em > 0 && <Botao secundario titulo={tr('Voltar um passo')} onPress={() => setEm(em - 1)} />}
      {!ultimo && <Botao secundario titulo={tr('Pular a explicação')} onPress={aoTerminar} />}
    </>
  );
}

function Figura({ figura }: { figura: FiguraDaAula }) {
  switch (figura) {
    case 'piano-inteiro': return <PianoInteiro />;
    case 'por-dentro': return <PorDentro />;
    case 'sentar': return <Sentar />;
    case 'mao-curva': return <MaoCurva />;
    case 'dedos': return <Dedos />;
    case 'maos-no-teclado': return <MaosNoTeclado />;
    case 'grupos': return <Grupos />;
    case 'nomes': return <Nomes />;
    case 'polegar-direita': return <Polegar lado="direita" />;
    case 'polegar-esquerda': return <Polegar lado="esquerda" />;
    case 'tom-e-semitom': return <TomESemitom />;
  }
}

const centralOuDo = (n: number) => (n === DO_CENTRAL ? nomeNota(n) : null);
const emTodoDo = (n: number) => (n % 12 === 0 ? nomeNota(n) : null);

function PianoInteiro() {
  const rolar = useRef<ScrollViewInstance>(null);
  const [tocada, setTocada] = useState<number>();
  const LARGURA = 52 * 24;
  return (
    <View style={{ gap: espaco.p }}>
      <ScrollView ref={rolar} horizontal onContentSizeChange={(w) => rolar.current?.scrollTo({ x: w * 0.3, animated: false })}>
        <PianoDesenhado de={21} ate={108} largura={LARGURA} rotulo={emTodoDo} acesas={{ [DO_CENTRAL]: '#C9C3FF', ...(tocada !== undefined && { [tocada]: COR_DA_VEZ }) }}
          aoTocar={(n) => { setTocada(n); tocar(n); }} descricao={tr('Piano com 88 teclas. O Dó central está marcado.')} />
      </ScrollView>
      <Texto suave>{tr('← grave · arraste de lado · agudo →')}</Texto>
      <Texto suave>{tr('Marcado em lilás: o Dó central, no meio do piano.')}</Texto>
    </View>
  );
}

function PorDentro() {
  const [apertada, setApertada] = useState(false);
  const volta = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(volta.current), []);
  const apertar = () => {
    clearTimeout(volta.current);
    setApertada(true);
    tocarNota(DO_CENTRAL, 1.2);
    volta.current = setTimeout(() => setApertada(false), 1200);
  };
  const corda = apertada ? `M 110 40 ${Array.from({ length: 12 }, (_, i) => `q 8 ${i % 2 ? 7 : -7} 16 0`).join(' ')}` : 'M 110 40 L 302 40';
  const nome = (x: number, y: number, texto: string) => <SvgText x={x} y={y} fontSize={13} fontFamily={fontes.textoForte} textAnchor="middle" fill={cores.texto}>{texto}</SvgText>;
  return (
    <View style={{ gap: espaco.p }}>
      <Svg width="100%" viewBox="0 0 320 190" style={{ aspectRatio: 320 / 190 }} role="img" accessibilityLabel={tr('Por dentro do piano: tecla, martelo, corda e abafador.')}>
        {/* Corda e abafador */}
        <Path d={corda} stroke="#B98B3E" strokeWidth={3} fill="none" />
        <Rect x={258} y={apertada ? 14 : 28} width={26} height={11} rx={3} fill="#8E1B2A" />
        {/* Martelo */}
        <Line x1={178} y1={140} x2={apertada ? 214 : 222} y2={apertada ? 54 : 100} stroke="#A9744F" strokeWidth={6} strokeLinecap="round" />
        <Circle cx={apertada ? 214 : 222} cy={apertada ? 52 : 98} r={13} fill="#EDE3CF" stroke="#8A7A5A" strokeWidth={2} />
        {/* Tecla, em balanço */}
        <Line x1={20} y1={apertada ? 156 : 140} x2={200} y2={apertada ? 136 : 140} stroke={apertada ? COR_DA_VEZ : '#FBF8F0'} strokeWidth={14} />
        <Path d="M 110 148 l -12 20 h 24 Z" fill="#6B6880" />
        {nome(45, 180, tr('Tecla'))}
        {nome(266, 108, tr('Martelo'))}
        {nome(150, 24, tr('Corda'))}
        {nome(274, 62, tr('Abafador'))}
      </Svg>
      <Botao secundario titulo={tr('Apertar a tecla')} onPress={apertar} />
    </View>
  );
}

function Sentar() {
  const nome = (x: number, y: number, texto: string) => <SvgText x={x} y={y} fontSize={12} fontFamily={fontes.textoForte} fill={cores.texto}>{texto}</SvgText>;
  return (
    <Svg width="100%" viewBox="0 0 320 240" style={{ aspectRatio: 320 / 240 }} role="img" accessibilityLabel={tr('Pessoa sentada ao piano, de lado, com o antebraço na altura das teclas.')}>
      <Line x1={10} y1={222} x2={310} y2={222} stroke={cores.textoSuave} strokeWidth={2} />
      {/* Piano */}
      <Path d="M 240 40 h 60 v 182 h -34 v -92 h -26 Z" fill="#0E0E12" stroke="#6B6880" />
      <Rect x={206} y={120} width={40} height={10} rx={2} fill="#FBF8F0" stroke="#6B6880" />
      {/* Banco */}
      <Path d="M 62 162 h 62 v 9 h -62 Z M 70 171 v 51 M 116 171 v 51" stroke="#6B6880" strokeWidth={6} fill="#6B6880" />
      {/* Pessoa: cabeça, costas, pernas e braço */}
      <Circle cx={116} cy={46} r={19} fill="#E8B48C" />
      <Path d="M 108 154 Q 100 108 113 72" stroke="#4A43D9" strokeWidth={22} strokeLinecap="round" fill="none" />
      <Path d="M 108 156 L 170 160 L 176 216 h 18" stroke="#2B2940" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M 116 82 L 138 122 L 204 118" stroke="#E8B48C" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* A linha que confere a altura */}
      <Line x1={132} y1={120} x2={240} y2={120} stroke={COR_DA_VEZ} strokeWidth={2} strokeDasharray="5 5" />
      {nome(150, 104, tr('mesma altura'))}
      {nome(14, 100, tr('costas soltas'))}
      {nome(18, 154, tr('meio banco'))}
      {nome(198, 238, tr('pés no chão'))}
    </Svg>
  );
}

function MaoCurva() {
  const mao = (certa: boolean) => (
    <Svg width="100%" viewBox="0 0 320 110" style={{ aspectRatio: 320 / 110 }} role="img"
      accessibilityLabel={certa ? tr('Certo: punho reto e dedos curvados.') : tr('Errado: punho caído e dedos esticados.')}>
      <Rect x={130} y={80} width={180} height={14} rx={2} fill="#FBF8F0" stroke="#6B6880" />
      <Path d={certa ? 'M 14 46 L 112 44 Q 160 22 196 40 Q 226 52 230 76' : 'M 14 62 L 112 94 Q 170 76 262 76'}
        stroke="#E8B48C" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d={certa ? 'M 128 54 Q 158 62 170 76' : 'M 128 94 L 178 82'} stroke="#D99A6E" strokeWidth={16} strokeLinecap="round" fill="none" />
      <SvgText x={14} y={18} fontSize={14} fontFamily={fontes.textoForte} fill={cores.texto}>{certa ? tr('✓ Assim: punho reto, dedos redondos') : tr('✕ Assim não: punho caído, dedos esticados')}</SvgText>
    </Svg>
  );
  return <View style={{ gap: espaco.m }}>{mao(true)}{mao(false)}</View>;
}

const nomesDosDedos = () => [tr('Polegar'), tr('Indicador'), tr('Médio'), tr('Anelar'), tr('Mindinho')];

function Dedos() {
  const [dedo, setDedo] = useState(1);
  return (
    <View style={{ gap: espaco.p }}>
      <Svg width="100%" viewBox="0 90 480 324" style={{ aspectRatio: 480 / 324 }} role="img" accessibilityLabel={tr('As duas mãos com os dedos numerados de 1 a 5.')}>
        <Mao mao={{ lado: 'esquerda', base: 0.4, ativo: dedo }} aoEscolher={setDedo} />
        <Mao mao={{ lado: 'direita', base: 6.6, ativo: dedo }} aoEscolher={setDedo} />
        <SvgText x={100} y={406} fontSize={15} fontFamily={fontes.textoForte} textAnchor="middle" fill={cores.texto}>{tr('Esquerda')}</SvgText>
        <SvgText x={380} y={406} fontSize={15} fontFamily={fontes.textoForte} textAnchor="middle" fill={cores.texto}>{tr('Direita')}</SvgText>
      </Svg>
      <Pilulas valor={String(dedo)} aoEscolher={(v) => setDedo(Number(v))} opcoes={[1, 2, 3, 4, 5].map((d) => ({ valor: String(d), rotulo: String(d) }))} />
      <Texto forte>{`${dedo}: ${nomesDosDedos()[dedo - 1]}`}</Texto>
    </View>
  );
}

function MaosNoTeclado() {
  return (
    <PianoDesenhado de={48} ate={71} rotulo={emTodoDo} aoTocar={tocar} maos={[{ lado: 'esquerda', base: 0 }, { lado: 'direita', base: 7 }]}
      descricao={tr('As duas mãos sobre o teclado: a esquerda do Dó grave ao Sol, a direita do Dó central ao Sol.')} />
  );
}

function Grupos() {
  const [grupo, setGrupo] = useState<'2' | '3'>('2');
  const doGrupo = (n: number) => ehPreta(n) && (grupo === '2' ? n % 12 < 5 : n % 12 > 5);
  const acesas = Object.fromEntries(Array.from({ length: 24 }, (_, i) => 60 + i).filter(doGrupo).map((n) => [n, COR_DA_VEZ]));
  return (
    <View style={{ gap: espaco.p }}>
      <PianoDesenhado de={60} ate={83} rotulo={emTodoDo} acesas={acesas} aoTocar={tocar} descricao={tr('Duas oitavas com os grupos de teclas pretas.')} />
      <Pilulas valor={grupo} aoEscolher={setGrupo} opcoes={[{ valor: '2', rotulo: tr('Grupos de duas') }, { valor: '3', rotulo: tr('Grupos de três') }]} />
    </View>
  );
}

function Nomes() {
  const [tocada, setTocada] = useState<number>();
  return (
    <PianoDesenhado de={60} ate={72} rotulo={(n) => nomeNota(n)} acesas={tocada === undefined ? {} : { [tocada]: COR_DA_VEZ }}
      aoTocar={(n) => { setTocada(n); tocar(n); }} descricao={tr('Uma oitava com o nome de cada tecla branca.')} />
  );
}

function Polegar({ lado }: { lado: Lado }) {
  const [nota, setNota] = useState(0);
  const escala = escalaMaior(lado === 'direita' ? DO_CENTRAL : DO_CENTRAL - 12);
  const andar = () => {
    const proxima = (nota + 1) % PASSOS_DA_ESCALA;
    setNota(proxima);
    tocar(escala[proxima]!);
  };
  const mao = passoDaEscala(lado, nota);
  return (
    <View style={{ gap: espaco.p }}>
      <PianoDesenhado de={escala[0]!} ate={escala[0]! + 14} rotulo={(n) => (n <= escala.at(-1)! ? nomeNota(n) : null)} acesas={{ [escala[nota]!]: COR_DA_VEZ }} maos={[mao]}
        descricao={tr('{0}, com o dedo {1}.', nomeNota(escala[nota]!), mao.ativo!)} />
      <Texto forte>{tr('{0}, com o dedo {1}.', nomeNota(escala[nota]!), mao.ativo!)}</Texto>
      <Botao secundario titulo={nota === PASSOS_DA_ESCALA - 1 ? tr('Voltar ao começo') : tr('Próxima nota')} onPress={andar} />
    </View>
  );
}

function TomESemitom() {
  const [tonica, setTonica] = useState<'60' | '67'>('60');
  const [salto, setSalto] = useState(0);
  const escala = escalaMaior(Number(tonica));
  const [de, ate] = [escala[salto]!, escala[salto + 1]!];
  const andar = () => { const s = (salto + 1) % SALTOS_DA_MAIOR.length; setSalto(s); tocar(escala[s + 1]!); };
  return (
    <View style={{ gap: espaco.p }}>
      <Pilulas valor={tonica} aoEscolher={(t) => { setTonica(t); setSalto(0); tocar(Number(t)); }} opcoes={[{ valor: '60', rotulo: tr('Escala de Dó') }, { valor: '67', rotulo: tr('Escala de Sol') }]} />
      <PianoDesenhado de={60} ate={79} rotulo={(n) => (escala.includes(n) ? nomeNota(n) : null)} acesas={{ ...Object.fromEntries(escala.map((n) => [n, '#C9C3FF'])), [de]: COR_DA_VEZ, [ate]: COR_DA_VEZ }}
        aoTocar={tocar} descricao={tr('As notas da escala marcadas no teclado.')} />
      <Texto forte>{tr('{0} → {1}: {2}', nomeNota(de), nomeNota(ate), SALTOS_DA_MAIOR[salto] === 2 ? tr('um tom') : tr('um semitom'))}</Texto>
      <Botao secundario titulo={tr('Próximo salto')} onPress={andar} />
    </View>
  );
}
