import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

export { FUNCOES, FUNCOES_TECNICAS, funcaoLivre } from './funcoes';

/** Ícone de traço para cada função/instrumento da escala. Função desconhecida vira nota musical. */
export function IconeInstrumento({ funcao, cor, tamanho = 20 }: { funcao: string; cor: string; tamanho?: number }) {
  const p = { stroke: cor, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const f = funcao.toLowerCase();
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      {f === 'ministro' && (<><Rect x={9} y={2} width={6} height={11} rx={3} {...p} /><Path d="M5 11a7 7 0 0014 0M12 18v4M8 22h8" {...p} /><Path d="M19 3l.8 1.6L21.5 5l-1.3 1.1.3 1.8-1.5-.9-1.5.9.3-1.8L16.5 5l1.7-.4z" {...p} strokeWidth={1.4} /></>)}
      {f === 'voz' && (<><Rect x={9} y={2} width={6} height={11} rx={3} {...p} /><Path d="M5 11a7 7 0 0014 0M12 18v4M8 22h8" {...p} /></>)}
      {f === 'teclado' && (<><Rect x={2} y={6} width={20} height={12} rx={2} {...p} /><Path d="M7 6v7M12 6v7M17 6v7M2 13h20" {...p} /></>)}
      {f === 'violão' && (<><Circle cx={9} cy={16} r={5} {...p} /><Circle cx={9} cy={16} r={1.5} {...p} /><Path d="M12.5 12.5L21 4M19 2l3 3" {...p} /></>)}
      {f === 'guitarra' && (<><Path d="M6 13c-3 1-4 5-1 7s6 1 7-2l1-3-3-3z" {...p} /><Path d="M11 13l9-9M18 2l4 4" {...p} /><Path d="M7 17h.01" {...p} /></>)}
      {f === 'baixo' && (<><Ellipse cx={8} cy={16} rx={4} ry={5} {...p} /><Path d="M10 12L21 3M19 1.5l3 3M6 15h4M6 18h4" {...p} /></>)}
      {f === 'bateria' && (<><Ellipse cx={12} cy={10} rx={8} ry={3} {...p} /><Path d="M4 10v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" {...p} /><Path d="M6 2l4 6M18 2l-4 6" {...p} /></>)}
      {f === 'som' && (<><Path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" {...p} /><Path d="M1 14h6M9 8h6M17 16h6" {...p} /></>)}
      {f === 'projeção' && (<><Rect x={2} y={3} width={20} height={14} rx={2} {...p} /><Path d="M8 21h8M12 17v4M6 8h12M6 12h8" {...p} /></>)}
      {f === 'transmissão' && (<><Rect x={2} y={7} width={14} height={11} rx={2} {...p} /><Path d="M16 11l6-4v11l-6-4" {...p} /><Circle cx={6} cy={4} r={1} {...p} /></>)}
      {f === 'iluminação' && (<><Path d="M9 18h6M10 22h4" {...p} /><Path d="M12 2a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5v1h6v-1c0-1 .3-1.8 1-2.5A6 6 0 0012 2z" {...p} /></>)}
      {!['ministro', 'voz', 'teclado', 'violão', 'guitarra', 'baixo', 'bateria', 'som', 'projeção', 'transmissão', 'iluminação'].includes(f) && (
        <><Path d="M9 18V5l11-2v13" {...p} /><Circle cx={6} cy={18} r={3} {...p} /><Circle cx={17} cy={16} r={3} {...p} /></>)}
    </Svg>
  );
}
