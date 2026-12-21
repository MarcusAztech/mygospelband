import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Ícones de traço da barra do app, iguais aos do protótipo. */
export function Icone({ nome, cor, tamanho = 22 }: { nome: 'hoje' | 'escola' | 'musicas' | 'ministerio' | 'perfil'; cor: string; tamanho?: number }) {
  const p = { stroke: cor, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      {nome === 'hoje' && (<><Circle cx={12} cy={12} r={4} {...p} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" {...p} /></>)}
      {nome === 'escola' && (<><Path d="M2 9l10-5 10 5-10 5z" {...p} /><Path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" {...p} /></>)}
      {nome === 'musicas' && (<><Path d="M9 18V5l11-2v13" {...p} /><Circle cx={6} cy={18} r={3} {...p} /><Circle cx={17} cy={16} r={3} {...p} /></>)}
      {nome === 'ministerio' && (<><Rect x={3} y={5} width={18} height={16} rx={2} {...p} /><Path d="M3 10h18M8 3v4M16 3v4" {...p} /></>)}
      {nome === 'perfil' && (<><Circle cx={12} cy={8} r={4} {...p} /><Path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" {...p} /></>)}
    </Svg>
  );
}
