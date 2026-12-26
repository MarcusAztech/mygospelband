import { Fragment, type ReactNode } from 'react';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fontes } from '../tema';
import { DEDOS, type MaoNoPiano, teclaDoDedo } from './mao-no-piano';
import { ehPreta } from './teclas';

/* O piano desenhado: laca preta, feltro vermelho, teclas compridas, e a mão vista de cima. Vale nos dois temas. */

export const BRANCA = 40;
const ALTURA = 170;
const PRETA = BRANCA * 0.58;
const ALTURA_DA_PRETA = ALTURA * 0.62;
/** A tampa e o feltro, em cima das teclas. */
export const TOPO = 22;
const PELE = '#E8B48C';
const CONTORNO = '#8A5A3C';
export const COR_DA_VEZ = '#F5B942';

/** A altura em que cada dedo encosta: o polegar na beira, o médio mais para dentro. */
const PONTA: Record<number, number> = { 1: 0.87, 2: 0.74, 3: 0.69, 4: 0.74, 5: 0.81 };

function brancasDe(de: number, ate: number): number[] {
  return Array.from({ length: ate - de + 1 }, (_, i) => de + i).filter((n) => !ehPreta(n));
}

export function PianoDesenhado({ de, ate, acesas = {}, rotulo, aoTocar, maos = [], largura, descricao, children }: {
  de: number; ate: number;
  /** A cor das teclas acesas. */
  acesas?: Record<number, string>;
  /** O que vai escrito na tecla branca. */
  rotulo?: (nota: number) => string | null;
  aoTocar?: (nota: number) => void;
  maos?: MaoNoPiano[];
  /** Em pontos, para quem rola de lado. Sem ela, ocupa a largura do cartão. */
  largura?: number;
  descricao: string;
  children?: ReactNode;
}) {
  const brancas = brancasDe(de, ate);
  const total = brancas.length * BRANCA;
  const alto = TOPO + ALTURA + (maos.length ? 150 : 8);
  const pretas = Array.from({ length: ate - de + 1 }, (_, i) => de + i).filter(ehPreta);
  return (
    <Svg width={largura ?? '100%'} height={largura ? (largura * alto) / total : undefined} viewBox={`0 0 ${total} ${alto}`}
      style={largura ? undefined : { aspectRatio: total / alto }} accessibilityLabel={descricao} role="img">
      <Rect x={0} y={0} width={total} height={TOPO + ALTURA + 8} rx={6} fill="#0E0E12" />
      <Rect x={4} y={4} width={total - 8} height={3} rx={1.5} fill="#FFFFFF" opacity={0.18} />
      <Rect x={0} y={TOPO - 5} width={total} height={5} fill="#8E1B2A" />
      {brancas.map((n, i) => {
        const nome = rotulo?.(n);
        return (
          <Fragment key={n}>
            <Rect x={i * BRANCA + 0.75} y={TOPO} width={BRANCA - 1.5} height={ALTURA} rx={3} fill={acesas[n] ?? '#FBF8F0'} onPress={aoTocar && (() => aoTocar(n))} />
            {!!nome && <SvgText x={(i + 0.5) * BRANCA} y={TOPO + ALTURA - 8} fontSize={13} fontFamily={fontes.textoForte} textAnchor="middle" fill="#2B2940">{nome}</SvgText>}
          </Fragment>
        );
      })}
      {pretas.map((n) => {
        const x = brancas.indexOf(n + 1) * BRANCA - PRETA / 2;
        return (
          <Fragment key={n}>
            <Rect x={x} y={TOPO} width={PRETA} height={ALTURA_DA_PRETA} rx={3} fill={acesas[n] ?? '#17171C'} onPress={aoTocar && (() => aoTocar(n))} />
            <Rect x={x + 4} y={TOPO} width={PRETA - 8} height={ALTURA_DA_PRETA - 9} rx={2} fill="#FFFFFF" opacity={0.12} onPress={aoTocar && (() => aoTocar(n))} />
          </Fragment>
        );
      })}
      {maos.map((m) => <Mao key={m.lado} mao={m} />)}
      {children}
    </Svg>
  );
}

/** A mão de cima: primeiro o contorno de tudo, depois a pele por cima, para sair uma silhueta só. */
export function Mao({ mao, aoEscolher }: { mao: MaoNoPiano; aoEscolher?: (dedo: number) => void }) {
  const lado = mao.lado === 'direita' ? 1 : -1;
  const meio = (mao.base + 2.5) * BRANCA;
  const chao = TOPO + ALTURA;
  const no = (d: number) => ({ x: meio + lado * (d - 3) * BRANCA * 0.74, y: chao + 42 + Math.abs(d - 3) * 7 });
  const ponta = (d: number) => ({ x: (teclaDoDedo(mao, d) + 0.5) * BRANCA, y: TOPO + ALTURA * PONTA[d]! });
  const raiz = { x: meio - lado * BRANCA * 1.05, y: chao + 92 };
  const p1 = ponta(1);
  const polegar = `M ${raiz.x} ${raiz.y} Q ${Math.min(raiz.x * lado, p1.x * lado) * lado - lado * 12} ${(raiz.y + p1.y) / 2} ${p1.x} ${p1.y}`;
  const dedo = (d: number) => `M ${no(d).x} ${no(d).y} L ${ponta(d).x} ${ponta(d).y}`;
  const palma = `M ${no(2).x} ${no(2).y} Q ${no(3).x} ${no(3).y - 14} ${no(5).x} ${no(5).y} L ${meio + lado * BRANCA * 1.15} ${chao + 122} L ${meio - lado * BRANCA * 0.75} ${chao + 124} L ${raiz.x} ${raiz.y} Z`;
  const braco = `M ${meio + lado * 6} ${chao + 118} L ${meio + lado * 10} ${chao + 160}`;
  const camada = (cor: string, sobra: number) => (
    <G stroke={cor} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <Path d={polegar} strokeWidth={28 + sobra} />
      <Path d={braco} strokeWidth={66 + sobra} />
      <Path d={palma} strokeWidth={20 + sobra} fill={cor} />
      {[2, 3, 4, 5].map((d) => <Path key={d} d={dedo(d)} strokeWidth={23 + sobra} />)}
    </G>
  );
  return (
    <G>
      {camada(CONTORNO, 4)}
      {camada(PELE, 0)}
      {/* Entre um dedo e outro, o risco que separa. */}
      {[2, 3, 4].map((d) => <Path key={d} d={`M ${(no(d).x + no(d + 1).x) / 2} ${no(d).y - 8} l ${lado * 0.5} 16`} stroke={CONTORNO} strokeWidth={2} strokeLinecap="round" />)}
      {/* Por baixo da palma o polegar não se vê: o tracejado mostra por onde ele vai. */}
      {mao.polegarEm !== undefined && <Path d={polegar} stroke={CONTORNO} strokeWidth={3} strokeDasharray="6 6" fill="none" />}
      {DEDOS.map((d) => {
        const { x, y } = ponta(d);
        const daVez = mao.ativo === d;
        return (
          <G key={d} onPress={aoEscolher && (() => aoEscolher(d))}>
            <Circle cx={x} cy={y} r={daVez ? 14 : 12} fill={daVez ? COR_DA_VEZ : '#17162B'} stroke="#FFFFFF" strokeWidth={2} />
            <SvgText x={x} y={y + 5} fontSize={15} fontFamily={fontes.textoForte} textAnchor="middle" fill={daVez ? '#17162B' : '#FFFFFF'}>{String(d)}</SvgText>
          </G>
        );
      })}
    </G>
  );
}
