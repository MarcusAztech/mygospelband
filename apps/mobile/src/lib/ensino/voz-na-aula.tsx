import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline, Rect } from 'react-native-svg';
import { Texto } from '../componentes';
import { cores, fontes, raio } from '../tema';
import type { Roteiro } from './canto';
import { desenhoDoCanto, type LeituraDoCanto } from './desenho-do-canto';

const ALTURA = 170;
/** Caixa mais estreita que isto não tem lugar para o nome. */
const CABE_O_NOME = 24;

export interface VozCantada { janelas: Roteiro['janelas']; leituras: LeituraDoCanto[][] }

/** Depois de cantar: as notas pedidas e, por cima, a linha do que saiu. */
export function VozNaAula({ notas, nomes, voz, tolerancia }: { notas: number[]; nomes: string[]; voz: VozCantada; tolerancia: number }) {
  const [largura, setLargura] = useState(280);
  const { caixas, tracos } = desenhoDoCanto(notas, voz.janelas, voz.leituras, tolerancia, { largura, altura: ALTURA });
  if (!tracos.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <View style={estilos.quadro} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} role="img" accessibilityLabel={tr('Desenho da sua voz sobre as notas pedidas. O resumo de cada nota vem a seguir.')}>
        <Svg width={largura} height={ALTURA}>
          {caixas.map((c) => <Rect key={c.indice} x={c.x} y={c.y} width={c.largura} height={c.altura} rx={4} fill={cores.certoClaro} stroke={cores.certo} strokeWidth={1.5} />)}
          {tracos.map((t, i) => (
            <Polyline key={i} points={t.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} fill="none" stroke={cores.primariaTexto} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
        {caixas.map((c) => c.largura >= CABE_O_NOME && (
          <Text key={c.indice} style={[estilos.nome, { left: c.x, width: c.largura, top: c.y > ALTURA / 2 ? c.y - 20 : c.y + c.altura + 2 }]}>{nomes[c.indice]}</Text>
        ))}
      </View>
      <Texto suave>{tr('A linha é a sua voz. Dentro da caixa, está afinada; acima, passou; abaixo, faltou subir.')}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  quadro: { height: ALTURA, borderRadius: raio.campo, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  nome: { position: 'absolute', textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 13, lineHeight: 18, color: cores.texto },
});
