import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { caminhoDoQr, matrizDoQr } from './qr';

/**
 * QR code para apontar a câmera. Fica preto no branco nos dois temas de propósito:
 * leitor de QR erra com cor invertida ou pouco contraste.
 */
export function CodigoQr({ texto, tamanho = 220, rotulo }: { texto: string; tamanho?: number; rotulo: string }) {
  const { lado, d } = useMemo(() => caminhoDoQr(matrizDoQr(texto)), [texto]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={rotulo} style={{ alignSelf: 'center', borderRadius: 12, overflow: 'hidden' }}>
      <Svg width={tamanho} height={tamanho} viewBox={`0 0 ${lado} ${lado}`}>
        <Rect x={0} y={0} width={lado} height={lado} fill="#FFFFFF" />
        <Path d={d} fill="#000000" />
      </Svg>
    </View>
  );
}
