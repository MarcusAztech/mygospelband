import { tr } from '@/lib/idioma';
import type { Clave, NotaEscrita } from '@mgb/contratos';
import Svg, { Circle, Ellipse, G, Line, Path, Text as Escrito } from 'react-native-svg';
import { cores, fontes } from '../tema';
import { NOME_CLAVE, ondeFica, posicao, suplementares } from './ler-notas';

/** Meio espaço da pauta: cada passo sobe isto. */
const MEIO = 6, BASE = 90, LARGURA = 320, ALTURA = 138, HASTE = 38;
const y = (pos: number) => BASE - pos * MEIO;

export type SituacaoDaNota = 'certa' | 'tropeco' | 'vez' | 'espera';
/** O sinal diz o mesmo que a cor. */
const SINAL: Partial<Record<SituacaoDaNota, string>> = { certa: '✓', tropeco: '○', vez: '▲' };
const DITO: Record<SituacaoDaNota, string> = { certa: 'certa', tropeco: tr('certa depois de errar'), vez: tr('a da vez'), espera: 'falta' };

/** Desenhadas à mão: nem todo aparelho tem letra com o desenho das claves. */
function DesenhoDaClave({ clave }: { clave: Clave }) {
  const traco = { stroke: cores.texto, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (clave === 'fa') {
    const fa = y(6);
    return (
      <G>
        <Circle cx={17} cy={fa + 1} r={4} fill={cores.texto} />
        <Path d={`M14 ${fa} C14 ${fa - 9} 20 ${fa - 13} 26 ${fa - 12} C35 ${fa - 11} 37 ${fa - 2} 34 ${fa + 8} C31 ${fa + 18} 23 ${fa + 26} 13 ${fa + 31}`} {...traco} strokeWidth={3.2} />
        <Circle cx={43} cy={fa - MEIO} r={2.4} fill={cores.texto} />
        <Circle cx={43} cy={fa + MEIO} r={2.4} fill={cores.texto} />
      </G>
    );
  }
  const sol = y(2);
  return (
    <G>
      <Path d={`M27 ${sol + 5} C22 ${sol + 4} 21 ${sol - 4} 27 ${sol - 6} C35 ${sol - 8} 40 ${sol + 1} 37 ${sol + 7} C33 ${sol + 15} 17 ${sol + 14} 14 ${sol + 3} C11 ${sol - 11} 20 ${sol - 20} 27 ${sol - 28} C34 ${sol - 36} 35 ${sol - 45} 33 ${sol - 51} C31 ${sol - 56} 25 ${sol - 48} 25 ${sol - 38} C25 ${sol - 30} 29 ${sol - 8} 31 ${sol + 20} C32 ${sol + 30} 21 ${sol + 32} 19 ${sol + 25}`}
        {...traco} strokeWidth={2.8} />
      <Circle cx={21} cy={sol + 24} r={3.6} fill={cores.texto} />
    </G>
  );
}

function Acidente({ x, em, qual }: { x: number; em: number; qual: 1 | -1 }) {
  const traco = { stroke: cores.texto, strokeLinecap: 'round' as const, fill: 'none' };
  if (qual === -1) return <Path d={`M${x - 3} ${em - 17} V${em + 6} C${x + 7} ${em} ${x + 6} ${em - 8} ${x - 3} ${em - 3}`} {...traco} strokeWidth={2} />;
  return (
    <G>
      <Path d={`M${x - 2.5} ${em - 10} V${em + 12} M${x + 2.5} ${em - 12} V${em + 10}`} {...traco} strokeWidth={1.6} />
      <Path d={`M${x - 6} ${em - 2.5} L${x + 6} ${em - 5.5} M${x - 6} ${em + 5.5} L${x + 6} ${em + 2.5}`} {...traco} strokeWidth={3} />
    </G>
  );
}

/** A pauta com a clave e as notas. O leitor de tela ouve o lugar de cada nota, não o nome: é o mesmo que os olhos veem. */
export function PautaDeNotas({ clave, notas, situacoes }: { clave: Clave; notas: NotaEscrita[]; situacoes?: SituacaoDaNota[] }) {
  const passo = (LARGURA - 80) / notas.length;
  const dito = notas.map((n, i) => `${ondeFica(n, clave)}${situacoes ? ` (${DITO[situacoes[i]!]})` : ''}`).join('; ');
  return (
    <Svg width="100%" viewBox={`0 0 ${LARGURA} ${ALTURA}`} style={{ aspectRatio: LARGURA / ALTURA }} accessibilityRole="image" accessibilityLabel={tr('{0}. Notas: {1}.', NOME_CLAVE[clave], dito)}>
      {[0, 2, 4, 6, 8].map((p) => <Line key={p} x1={4} x2={LARGURA - 4} y1={y(p)} y2={y(p)} stroke={cores.textoSuave} strokeWidth={1.2} />)}
      <DesenhoDaClave clave={clave} />
      {notas.map((n, i) => {
        const x = 72 + passo * (i + 0.5);
        const pos = posicao(n, clave);
        const s = situacoes?.[i];
        const sobe = pos < 4;
        return (
          <G key={i}>
            {suplementares(pos).map((l) => <Line key={l} x1={x - 12} x2={x + 12} y1={y(l)} y2={y(l)} stroke={cores.texto} strokeWidth={1.4} />)}
            {n.acidente !== 0 && <Acidente x={x - 17} em={y(pos)} qual={n.acidente} />}
            <Ellipse cx={x} cy={y(pos)} rx={7} ry={5.2} fill={cores.texto} transform={`rotate(-20 ${x} ${y(pos)})`} />
            <Line x1={x + (sobe ? 6.4 : -6.4)} x2={x + (sobe ? 6.4 : -6.4)} y1={y(pos)} y2={y(pos) + (sobe ? -HASTE : HASTE)} stroke={cores.texto} strokeWidth={2} />
            {s && SINAL[s] && (
              <Escrito x={x} y={ALTURA - 2} fontSize={14} fontFamily={fontes.textoForte} textAnchor="middle"
                fill={s === 'certa' ? cores.certo : s === 'tropeco' ? cores.alerta : cores.primariaTexto}>{SINAL[s]}</Escrito>
            )}
          </G>
        );
      })}
    </Svg>
  );
}
