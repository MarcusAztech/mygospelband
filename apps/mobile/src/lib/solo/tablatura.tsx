import type { Solo } from '@mgb/contratos';
import { memo, useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { cores, fontes, raio } from '../tema';
import { notaEm } from './mao';
import { sinalDaNota } from './textos';

const LINHA = 18;
const TOPO = 38;
/** Espaço da nota mais curta: cabem dois algarismos. */
const NOTA_CURTA = 19;
const CURSOR = 0.3;

/** A tablatura que passa por baixo de um traço parado, no ritmo do som. */
export function Tablatura({ solo, pulso }: { solo: Solo; pulso: () => number }) {
  const [largura, setLargura] = useState(0);
  const [agora, setAgora] = useState(0);
  useEffect(() => {
    let quadro = 0;
    const andar = () => { setAgora(pulso()); quadro = requestAnimationFrame(andar); };
    quadro = requestAnimationFrame(andar);
    return () => cancelAnimationFrame(quadro);
  }, [pulso]);
  const porPulso = useMemo(() => NOTA_CURTA / Math.min(0.5, ...solo.notas.map((n) => n.dura)), [solo]);
  const cursor = Math.round(largura * CURSOR);
  return (
    <View style={estilos.caixa} onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)} role="img"
      accessibilityLabel="Tablatura do solo. A linha de cima é a corda mais fina.">
      {[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={[estilos.linha, { top: TOPO + i * LINHA }]} />)}
      <View style={[estilos.cursor, { left: cursor }]} />
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, transform: [{ translateX: cursor - agora * porPulso }] }}>
        <Notas solo={solo} porPulso={porPulso} atual={notaEm(solo.notas, agora)} />
      </View>
    </View>
  );
}

const Notas = memo(function Notas({ solo, porPulso, atual }: { solo: Solo; porPulso: number; atual: number }) {
  const { notas, acordes, anacruse, pulsosPorCompasso, partes } = solo;
  const compassos = Math.round((partes.at(-1)!.ate - anacruse) / pulsosPorCompasso);
  return (
    <>
      {Array.from({ length: compassos + 1 }, (_, i) => (
        <View key={`c${i}`} style={[estilos.barra, { left: (anacruse + i * pulsosPorCompasso) * porPulso - 9 }]} />
      ))}
      {acordes.map((a) => <Text key={`a${a.em}`} style={[estilos.acorde, { left: a.em * porPulso - 5 }]}>{a.nome}</Text>)}
      {notas.map((n, i) => {
        const sinal = sinalDaNota(n, notas[i - 1]);
        const x = n.em * porPulso;
        return (
          <View key={n.em} style={[estilos.nota, { left: x - 12, top: TOPO + (n.corda - 1) * LINHA - 20 }]}>
            <Text style={estilos.sinal}>{sinal}</Text>
            <Text style={[estilos.casa, i === atual && estilos.atual]}>{n.casa}</Text>
          </View>
        );
      })}
    </>
  );
});

const estilos = StyleSheet.create({
  caixa: { height: TOPO + 5 * LINHA + 16, borderRadius: raio.campo, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  linha: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: cores.textoSuave, opacity: 0.45 },
  cursor: { position: 'absolute', top: 18, bottom: 4, width: 2, marginLeft: -1, backgroundColor: cores.primaria, opacity: 0.5 },
  barra: { position: 'absolute', top: TOPO, height: 5 * LINHA, width: 2, backgroundColor: cores.textoSuave, opacity: 0.45 },
  acorde: { position: 'absolute', top: 1, fontFamily: fontes.textoForte, fontSize: 12, color: cores.primariaTexto },
  nota: { position: 'absolute', width: 24, height: 30, alignItems: 'center' },
  sinal: { height: 11, fontFamily: fontes.textoForte, fontSize: 9, lineHeight: 11, color: cores.textoSuave },
  casa: { fontFamily: fontes.textoForte, fontSize: 12, lineHeight: 17, minWidth: 16, textAlign: 'center', color: cores.texto, backgroundColor: cores.neutroSuave, borderRadius: 6, overflow: 'hidden' },
  atual: { color: cores.sobrePrimaria, backgroundColor: cores.primaria },
});
