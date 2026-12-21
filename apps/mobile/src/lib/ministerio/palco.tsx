import type { MembroDoMinisterio } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Avatar } from '../avatar';
import { IconeInstrumento } from '../instrumentos';
import { espaco, fontes } from '../tema';
import { FUNCAO_DO_INSTRUMENTO } from './cores';

const NATIVO = Platform.OS !== 'web';
// O palco é sempre escuro (luz de show), nos dois temas.
const FUNDO_PALCO = '#1B1838';
const TABLADO = '#3A2E5C';
const LUZES = [['#FFD45C', '#FF7AB6'], ['#5CE1FF', '#7C6CFF'], ['#7CFFB2', '#FFD45C'], ['#FF8A4C', '#C45CFF']] as const;

/** Um músico em pixel art: o avatar como cabeça, a camiseta na cor do ministério e o instrumento na mão. */
function Musico({ pessoa, cor, tocando, aoTocar }: {
  pessoa: MembroDoMinisterio; cor: string; tocando: boolean; aoTocar: () => void;
}) {
  const pulo = useRef(new Animated.Value(0)).current;
  const nota = useRef(new Animated.Value(0)).current;
  const respirar = useRef(new Animated.Value(0)).current;
  const funcao = FUNCAO_DO_INSTRUMENTO[pessoa.instrumentos[0] ?? 'outro'];

  // Parado, respira devagar; tocando, balança no ritmo e solta notas.
  useEffect(() => {
    const r = Animated.loop(Animated.sequence([
      Animated.timing(respirar, { toValue: 1, duration: 1400 + (pessoa.nome.length % 5) * 120, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
      Animated.timing(respirar, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
    ]));
    r.start();
    return () => r.stop();
  }, [respirar, pessoa.nome]);

  useEffect(() => {
    if (!tocando) { pulo.stopAnimation(); pulo.setValue(0); nota.stopAnimation(); nota.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(pulo, { toValue: 1, duration: 230, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }),
      Animated.timing(pulo, { toValue: 0, duration: 230, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO }),
    ]));
    const n = Animated.loop(Animated.timing(nota, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }));
    a.start(); n.start();
    return () => { a.stop(); n.stop(); };
  }, [tocando, pulo, nota]);

  const y = Animated.add(
    respirar.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }),
    pulo.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }),
  );
  const giro = pulo.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '10deg'] });

  return (
    <Pressable onPress={aoTocar} accessibilityRole="button" style={estilos.musico}
      accessibilityLabel={`${pessoa.nome}, ${pessoa.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i]).join(' e ') || 'sem instrumento'}. Toque para ${tocando ? 'parar' : 'tocar'}.`}>
      {tocando && (
        <Animated.Text style={[estilos.nota, {
          opacity: nota.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.8, 0] }),
          transform: [{ translateY: nota.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) },
            { translateX: nota.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }) }],
        }]}>♪</Animated.Text>
      )}
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: y }] }}>
        <Avatar nome={pessoa.nome} pixel={pessoa.avatar} tamanho={44} />
        <Svg width={44} height={30} viewBox="0 0 22 15" aria-hidden>
          <Rect x={5} y={0} width={12} height={9} fill={cor} />
          <Rect x={2} y={1} width={3} height={7} fill={cor} />
          <Rect x={17} y={1} width={3} height={7} fill={cor} />
          <Rect x={6} y={9} width={4} height={6} fill="#2B2440" />
          <Rect x={12} y={9} width={4} height={6} fill="#2B2440" />
        </Svg>
        <Animated.View style={[estilos.instrumento, { transform: [{ rotate: giro }] }]}>
          <IconeInstrumento funcao={funcao} cor="#FFFFFF" tamanho={22} />
        </Animated.View>
      </Animated.View>
      <Text style={estilos.nome} numberOfLines={1}>{pessoa.nome.split(' ')[0]}</Text>
    </Pressable>
  );
}

/**
 * Palco do ministério: luzes, tablado e os músicos em pixel art.
 * Tocar num músico faz ele tocar; "Luzes" troca a cor dos refletores (prévia da iluminação automática).
 */
export function Palco({ membros, cor }: { membros: MembroDoMinisterio[]; cor: string }) {
  const [tocando, setTocando] = useState<Set<string>>(new Set());
  const [luz, setLuz] = useState(0);
  const brilho = useRef(new Animated.Value(0)).current;
  const [l1, l2] = LUZES[luz % LUZES.length]!;
  const todos = tocando.size > 0 && tocando.size === membros.length;

  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(brilho, { toValue: 1, duration: 1800, useNativeDriver: NATIVO }),
      Animated.timing(brilho, { toValue: 0, duration: 1800, useNativeDriver: NATIVO }),
    ]));
    a.start();
    return () => a.stop();
  }, [brilho]);

  // Até 2 fileiras: quem tem bateria e teclado fica atrás.
  const fileiras = useMemo(() => {
    const fundo = membros.filter((m) => m.instrumentos.some((i) => i === 'bateria' || i === 'teclado'));
    const frente = membros.filter((m) => !fundo.includes(m));
    return [fundo, frente].filter((f) => f.length > 0);
  }, [membros]);

  const alternar = (id: string) => setTocando((t) => {
    const n = new Set(t);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  return (
    <View style={estilos.palco}>
      <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="luz1" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={l1} stopOpacity={0.55} /><Stop offset="1" stopColor={l1} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="luz2" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={l2} stopOpacity={0.55} /><Stop offset="1" stopColor={l2} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={360} height={260} fill={FUNDO_PALCO} />
        {/* treliça com refletores */}
        <Rect x={0} y={10} width={360} height={6} fill="#4A4270" />
        {[50, 130, 230, 310].map((x, i) => (
          <Rect key={x} x={x - 7} y={14} width={14} height={10} fill={i % 2 ? l2 : l1} />
        ))}
        <Path d="M50 24 L10 230 L130 230 Z" fill="url(#luz1)" />
        <Path d="M130 24 L90 230 L200 230 Z" fill="url(#luz2)" />
        <Path d="M230 24 L170 230 L280 230 Z" fill="url(#luz1)" />
        <Path d="M310 24 L250 230 L350 230 Z" fill="url(#luz2)" />
        {/* tablado */}
        <Rect x={0} y={214} width={360} height={46} fill={TABLADO} />
        <Rect x={0} y={214} width={360} height={4} fill={cor} />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Rect key={i} x={i * 40 + 18} y={226} width={20} height={3} fill="#4E4178" />)}
      </Svg>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: l1,
        opacity: brilho.interpolate({ inputRange: [0, 1], outputRange: [0, tocando.size ? 0.08 : 0.03] }) }]} />

      <View style={estilos.cena}>
        {membros.length === 0 && <Text style={estilos.vazio}>Palco vazio. A liderança adiciona os músicos em "Editar ministério".</Text>}
        {fileiras.map((f, n) => (
          <View key={n} style={[estilos.fileira, n === 0 && fileiras.length > 1 && estilos.fundo]}>
            {f.map((p) => <Musico key={p.membroId} pessoa={p} cor={cor} tocando={tocando.has(p.membroId)} aoTocar={() => alternar(p.membroId)} />)}
          </View>
        ))}
      </View>

      <View style={estilos.controles}>
        {membros.length > 0 && (
          <Pressable accessibilityRole="button" style={estilos.controle}
            onPress={() => setTocando(todos ? new Set() : new Set(membros.map((m) => m.membroId)))}>
            <Text style={estilos.textoControle}>{todos ? '■ Parar' : '▶ Todos tocam'}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Trocar a cor das luzes" style={estilos.controle} onPress={() => setLuz((l) => l + 1)}>
          <Text style={estilos.textoControle}>✦ Luzes</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  palco: { width: '100%', minHeight: 300, borderRadius: 24, overflow: 'hidden', backgroundColor: FUNDO_PALCO, justifyContent: 'flex-end' },
  cena: { paddingTop: 64, paddingBottom: 30, paddingHorizontal: espaco.p, gap: 0 },
  fileira: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  fundo: { transform: [{ scale: 0.9 }], marginBottom: 6 },
  musico: { width: 72, alignItems: 'center' },
  instrumento: { position: 'absolute', bottom: 2, right: -2, backgroundColor: 'rgba(0,0,0,.35)', borderRadius: 999, padding: 3 },
  nome: { fontFamily: fontes.textoForte, fontSize: 11, color: '#F2F0FA', marginTop: 3, paddingHorizontal: 6, paddingVertical: 1,
    borderRadius: 999, backgroundColor: 'rgba(0,0,0,.45)', maxWidth: 76 },
  nota: { position: 'absolute', top: -6, right: 6, fontSize: 18, color: '#FFD45C', zIndex: 2 },
  vazio: { color: '#E6E3F5', fontFamily: fontes.textoMedio, textAlign: 'center', padding: espaco.g },
  controles: { position: 'absolute', top: 30, right: 10, flexDirection: 'row', gap: 6 },
  controle: { backgroundColor: 'rgba(255,255,255,.14)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  textoControle: { color: '#FFFFFF', fontFamily: fontes.textoForte, fontSize: 12 },
});
