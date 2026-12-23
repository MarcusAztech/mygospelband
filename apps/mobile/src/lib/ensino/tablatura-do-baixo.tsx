import Svg, { G, Line, Rect, Text as Escrito } from 'react-native-svg';
import { StyleSheet, View } from 'react-native';
import { cores, espaco, fontes, raio } from '../tema';
import { type CompassoDaBanda, TEMPOS } from './improviso';
import type { NotaDaLinha } from './linha-de-baixo';

const LARGURA = 150, ALTURA = 108, TOPO = 34, ENTRE = 16, MARGEM = 20;
const CORDAS = [1, 2, 3, 4];

/** A linha em tablatura, um quadro por acorde: a corda mais fina em cima e o número da casa. `soa` acende a nota da vez. */
export function TablaturaDoBaixo({ acordes, linha, compasso, soa }: { acordes: string[]; linha: NotaDaLinha[][]; compasso: CompassoDaBanda; soa: { compasso: number; nota: number } | null }) {
  const x = (tempo: number) => MARGEM + (tempo / TEMPOS[compasso]) * (LARGURA - MARGEM - 6);
  const y = (corda: number) => TOPO + (corda - 1) * ENTRE;
  return (
    <View style={estilos.quadros}>
      {linha.map((notas, c) => (
        <View key={c} style={[estilos.quadro, soa?.compasso === c && estilos.agora]} role="img"
          accessibilityLabel={`${acordes[c]}: ${notas.map((n) => `${n.nome}, corda ${n.corda}, ${n.casa ? `casa ${n.casa}` : 'solta'}`).join('; ')}`}>
          <Svg width="100%" viewBox={`0 0 ${LARGURA} ${ALTURA}`} style={{ aspectRatio: LARGURA / ALTURA }}>
            <Escrito x={8} y={17} fontSize={15} fontFamily={fontes.textoForte} fill={cores.primariaTexto}>{acordes[c]}</Escrito>
            {CORDAS.map((corda) => <Line key={corda} x1={4} x2={LARGURA - 4} y1={y(corda)} y2={y(corda)} stroke={cores.textoSuave} strokeWidth={1} />)}
            {notas.map((n, i) => {
              const acesa = soa?.compasso === c && soa.nota === i;
              return (
                <G key={i}>
                  {/* O fundo do número interrompe a corda, como numa tablatura impressa. */}
                  <Rect x={x(n.tempo) - 8} y={y(n.corda) - 8} width={16} height={16} rx={8} fill={acesa ? cores.primaria : cores.cartao} />
                  <Escrito x={x(n.tempo)} y={y(n.corda) + 5} fontSize={14} fontFamily={fontes.textoForte} textAnchor="middle" fill={acesa ? cores.sobrePrimaria : cores.texto}>{n.casa}</Escrito>
                  <Escrito x={x(n.tempo)} y={ALTURA - 6} fontSize={11} fontFamily={fontes.textoMedio} textAnchor="middle" fill={cores.textoSuave}>{n.nome}</Escrito>
                </G>
              );
            })}
          </Svg>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  quadros: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  quadro: { flexGrow: 1, flexBasis: 125, maxWidth: 260, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.primariaClara, backgroundColor: cores.cartao, overflow: 'hidden' },
  agora: { borderColor: cores.primaria },
});
