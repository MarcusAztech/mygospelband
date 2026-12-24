import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { Texto } from '../componentes';
import { cores, fontes, raio } from '../tema';
import { desenhoDoTempo, fraseDoCaminho, type ToqueNoTempo } from './desenho-do-tempo';

const ALTURA = 120, BORDA = 12, LADO = 44;
/** Com menos pontos do que isto, o mapa de erros já diz tudo. */
const MINIMO = 4;
/** Daqui em diante as bolinhas se encostam. */
const MUITOS = 30;

/** Depois de um exercício de tempo: cada toque em volta da linha do tempo certo, do primeiro ao último. Na música inteira, cada ponto é um compasso. */
export function ToquesNoTempo({ toques, compassos }: { toques: ToqueNoTempo[]; compassos?: boolean }) {
  const [largura, setLargura] = useState(280);
  if (toques.filter((t) => t.desvio !== null).length < MINIMO) return null;
  const { pontos, faixa, sombras } = desenhoDoTempo(toques, { largura: largura - LADO - BORDA * 2, altura: ALTURA - BORDA * 2 });
  // Com o clique sumindo e voltando, começo e fim não dizem se a pessoa correu.
  const caminho = sombras.length ? null : fraseDoCaminho(toques);
  return (
    <View style={{ gap: 4 }}>
      <Text style={estilos.titulo}>{compassos ? tr('Do primeiro ao último compasso') : tr('Do primeiro ao último toque')}</Text>
      <View style={estilos.quadro} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} role="img"
        accessibilityLabel={tr('Desenho dos {0}: {1} de {2} no tempo.', compassos ? tr('compassos') : tr('toques'), pontos.filter((p) => p.certo).length, toques.length)}>
        <Svg width={largura} height={ALTURA}>
          {sombras.map((s, i) => <Rect key={i} x={LADO + BORDA + s.x} y={0} width={s.largura} height={ALTURA} fill={cores.primariaClara} />)}
          <Rect x={LADO} y={BORDA + faixa.y} width={largura} height={faixa.altura} fill={cores.certoClaro} />
          <Line x1={LADO} x2={largura} y1={ALTURA / 2} y2={ALTURA / 2} stroke={cores.certo} strokeWidth={1.5} strokeDasharray="6 4" />
          {/* Fora do tempo o ponto é vazado: a forma diz o mesmo que a cor. */}
          {pontos.map((p, i) => (
            <Circle key={i} cx={LADO + BORDA + p.x} cy={BORDA + p.y} r={pontos.length > MUITOS ? 3 : 5} fill={p.certo ? cores.certo : cores.neutroSuave} stroke={p.certo ? cores.certo : cores.alerta} strokeWidth={2.5} />
          ))}
        </Svg>
        <Text style={[estilos.lado, { top: 8 }]}>{tr('cedo')}</Text>
        <Text style={[estilos.lado, { bottom: 8 }]}>{tr('tarde')}</Text>
      </View>
      {caminho ? <Texto>{caminho}</Texto> : <Texto suave>{tr('Cada bolinha é um {0}. No meio, está no tempo.{1}', compassos ? tr('compasso') : tr('toque'), sombras.length ? tr(' As faixas marcam onde o clique sumiu.') : '')}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontFamily: fontes.titulo, fontSize: 16, color: cores.texto },
  quadro: { height: ALTURA, borderRadius: raio.campo, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  lado: { position: 'absolute', left: 8, fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
