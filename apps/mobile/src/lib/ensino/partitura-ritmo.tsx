import { tr } from '@/lib/idioma';
import type { CompassoRitmo, FiguraRitmo } from '@mgb/contratos';
import { MEDIDA_RITMO } from '@mgb/contratos';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Text as Escrito } from 'react-native-svg';
import { cores, fontes } from '../tema';
import { descrever, desenhar } from './ler-ritmo';
import { type EstadoPonto, noTempo } from './mapa';

const LARGURA = 320, ALTURA = 92, INICIO = 46, UTIL = 262, LINHA = 56, TOPO = 24;
const HASTE = 5.5;

/** O sinal diz o mesmo que a cor, para quem não distingue as cores. */
const SINAL: Partial<Record<EstadoPonto, string>> = { certo: '✓', cedo: '←', tarde: '→', faltou: '○' };
const DITO: Partial<Record<EstadoPonto, string>> = { certo: tr('certa'), cedo: tr('adiantada'), tarde: tr('atrasada'), faltou: tr('faltou') };

/** Uma figura sozinha: cabeça, haste, bandeiras e ponto, ou o desenho da pausa. */
function Figura({ x, dura, pausa, bandeiras }: { x: number; dura: number; pausa: boolean; bandeiras: number }) {
  const cor = cores.texto;
  const ponto = [3, 6, 12].includes(dura) && <Circle cx={x + 12} cy={LINHA - 4} r={2.2} fill={cor} />;
  if (pausa) {
    return dura >= 4
      ? <Path d={`M${x - 3} ${LINHA - 16} L${x + 4} ${LINHA - 7} C${x - 1} ${LINHA - 3} ${x} ${LINHA} ${x + 5} ${LINHA + 6} C${x - 2} ${LINHA + 3} ${x - 4} ${LINHA + 8} ${x + 1} ${LINHA + 13}`}
          stroke={cor} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      : (
        <G>
          <Circle cx={x - 3} cy={LINHA - 7} r={3} fill={cor} />
          <Path d={`M${x - 3} ${LINHA - 5} Q${x + 3} ${LINHA - 4} ${x + 6} ${LINHA - 10} L${x + 1} ${LINHA + 10}`} stroke={cor} strokeWidth={2} strokeLinecap="round" fill="none" />
        </G>
      );
  }
  return (
    <G>
      <Ellipse cx={x} cy={LINHA} rx={6} ry={4.4} fill={dura >= 8 ? cores.cartao : cor} stroke={cor} strokeWidth={dura >= 8 ? 2 : 0} transform={`rotate(-20 ${x} ${LINHA})`} />
      <Line x1={x + HASTE} y1={LINHA - 2} x2={x + HASTE} y2={TOPO} stroke={cor} strokeWidth={2} />
      {Array.from({ length: bandeiras }, (_, i) => (
        <Path key={i} d={`M${x + HASTE} ${TOPO + i * 8} q1 6 7 9 q3 4 1 9`} stroke={cor} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      ))}
      {ponto}
    </G>
  );
}

/** Um compasso escrito numa linha só, com a contagem embaixo. `desvios`: erro em ms de cada nota, para marcar o que aconteceu. */
export function CompassoEscrito({ figuras, compasso, mostrarFormula = false, fim = false, desvios, apagado = false, semContagem = false }: {
  figuras: FiguraRitmo[]; compasso: CompassoRitmo; mostrarFormula?: boolean; fim?: boolean; desvios?: (number | null)[]; apagado?: boolean; semContagem?: boolean;
}) {
  const { itens, barras, contagem } = desenhar(figuras, compasso);
  const x = (em: number) => INICIO + (em / MEDIDA_RITMO[compasso].compasso) * UTIL;
  const [cima, baixo] = compasso.split('/');
  const estados = desvios?.map((d) => noTempo('', d).estado);
  let nota = 0;
  const marcas = itens.flatMap((i) => (i.pausa ? [] : [{ em: i.em, estado: estados?.[nota++] }]));
  const resultado = estados ? `. Resultado: ${estados.map((e) => DITO[e]).join(', ')}` : '';
  const corDe = (e: EstadoPonto) => (e === 'certo' ? cores.certo : cores.alerta);
  return (
    <Svg width="100%" viewBox={`0 0 ${LARGURA} ${ALTURA}`} style={{ aspectRatio: LARGURA / ALTURA, opacity: apagado ? 0.45 : 1 }}
      accessibilityRole="image" accessibilityLabel={`${mostrarFormula ? tr('Compasso {0}. ', compasso) : ''}${descrever(figuras)}${resultado}`}>
      <Line x1={4} y1={LINHA} x2={LARGURA - 6} y2={LINHA} stroke={cores.textoSuave} strokeWidth={1.2} />
      {mostrarFormula && <Escrito x={16} y={LINHA - 4} fontSize={22} fontFamily={fontes.textoForte} fill={cores.texto} textAnchor="middle">{cima}</Escrito>}
      {mostrarFormula && <Escrito x={16} y={LINHA + 20} fontSize={22} fontFamily={fontes.textoForte} fill={cores.texto} textAnchor="middle">{baixo}</Escrito>}
      {itens.map((i) => <Figura key={i.em} x={x(i.em)} {...i} />)}
      {barras.map((b) => (
        <Rect key={`${b.de}-${b.linha}`} x={x(b.de) + HASTE - 1} y={TOPO + (b.linha - 1) * 8} width={x(b.ate) - x(b.de) + 2} height={5} fill={cores.texto} />
      ))}
      {!semContagem && contagem.map((c) => (
        <Escrito key={c.em} x={x(c.em)} y={86} fontSize={13} fontFamily={fontes.textoForte} fill={cores.textoSuave} textAnchor="middle">{c.texto}</Escrito>
      ))}
      {marcas.map((m) => m.estado && (
        <Escrito key={m.em} x={x(m.em)} y={14} fontSize={15} fontFamily={fontes.textoForte} fill={corDe(m.estado)} textAnchor="middle">{SINAL[m.estado]}</Escrito>
      ))}
      <Line x1={LARGURA - 8} y1={LINHA - 14} x2={LARGURA - 8} y2={LINHA + 14} stroke={cores.texto} strokeWidth={fim ? 4 : 1.6} />
      {fim && <Line x1={LARGURA - 14} y1={LINHA - 14} x2={LARGURA - 14} y2={LINHA + 14} stroke={cores.texto} strokeWidth={1.6} />}
    </Svg>
  );
}

/** A figura pequena da legenda. Quem lê é o texto ao lado. */
export function FiguraPequena({ figura }: { figura: FiguraRitmo }) {
  return (
    <Svg width={30} height={36} viewBox={`-12 18 34 52`} aria-hidden>
      <Figura x={0} dura={figura.dura} pausa={figura.pausa} bandeiras={figura.dura === 1 ? 2 : figura.dura < 4 ? 1 : 0} />
    </Svg>
  );
}
