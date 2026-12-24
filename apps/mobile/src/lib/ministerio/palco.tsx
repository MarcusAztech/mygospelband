import { tr } from '@/lib/idioma';
import type { MembroDoMinisterio } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

type Gesto = 'cordas' | 'teclado' | 'bateria' | 'voz' | 'outro';

/** O primeiro instrumento da pessoa decide o que ela segura e como se mexe. */
export function gestoDe(instrumentos: string[]): Gesto {
  const i = instrumentos[0];
  if (i === 'violao' || i === 'guitarra' || i === 'baixo') return 'cordas';
  if (i === 'teclado' || i === 'bateria' || i === 'voz') return i;
  return 'outro';
}

const CORPO_CORDAS = { violao: '#C98A4B', guitarra: '#E0435A', baixo: '#3C6FD8' } as const;
const ESCURO = '#2B2440';

/** Instrumento de cordas em pixel art (violão, guitarra ou baixo), atravessado no corpo. */
function Cordas({ tipo }: { tipo: keyof typeof CORPO_CORDAS }) {
  const braco = tipo === 'baixo' ? 13 : 11;
  return (
    <Svg width={52} height={20} viewBox="0 0 26 10" aria-hidden {...NITIDO}>
      <Rect x={9} y={3.5} width={braco} height={2} fill="#7A5230" />
      <Rect x={9 + braco} y={2.5} width={3} height={4} fill={ESCURO} />
      <Rect x={1} y={1} width={9} height={8} fill={CORPO_CORDAS[tipo]} />
      <Rect x={0} y={2} width={1} height={6} fill={CORPO_CORDAS[tipo]} />
      <Rect x={10} y={2} width={1} height={6} fill={CORPO_CORDAS[tipo]} />
      {tipo === 'violao' ? <Rect x={5} y={4} width={2} height={2} fill={ESCURO} /> : <Rect x={3} y={3} width={5} height={1} fill="#FFFFFF" opacity={0.5} />}
    </Svg>
  );
}

const NITIDO = { shapeRendering: 'crispEdges' } as object;

/** Um músico em pixel art: o avatar como cabeça, a camiseta na cor do ministério e o instrumento com o gesto dele. */
function Musico({ pessoa, cor, tocando, batida, aoTocar }: {
  pessoa: MembroDoMinisterio; cor: string; tocando: boolean; batida: Animated.Value; aoTocar: () => void;
}) {
  const ativo = useRef(new Animated.Value(0)).current;
  const nota = useRef(new Animated.Value(0)).current;
  const respirar = useRef(new Animated.Value(0)).current;
  const gesto = gestoDe(pessoa.instrumentos);
  const tipoCordas = (['violao', 'guitarra', 'baixo'] as const).find((t) => t === pessoa.instrumentos[0]) ?? 'violao';
  const funcao = FUNCAO_DO_INSTRUMENTO[(pessoa.instrumentos[0] ?? 'outro') as keyof typeof FUNCAO_DO_INSTRUMENTO] ?? 'Outro';

  // Parado, respira devagar.
  useEffect(() => {
    const r = Animated.loop(Animated.sequence([
      Animated.timing(respirar, { toValue: 1, duration: 1400 + (pessoa.nome.length % 5) * 120, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
      Animated.timing(respirar, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
    ]));
    r.start();
    return () => r.stop();
  }, [respirar, pessoa.nome]);

  // Entra e sai do ritmo suavemente; a batida é a mesma do palco inteiro, então todos tocam juntos.
  useEffect(() => {
    Animated.timing(ativo, { toValue: tocando ? 1 : 0, duration: 180, useNativeDriver: NATIVO }).start();
    if (!tocando) { nota.stopAnimation(); nota.setValue(0); return; }
    const n = Animated.loop(Animated.timing(nota, { toValue: 1, duration: gesto === 'voz' ? 900 : 1100, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }));
    n.start();
    return () => n.stop();
  }, [tocando, ativo, nota, gesto]);

  const mov = Animated.multiply(batida, ativo);
  const entre = (a: number | string, b: number | string) => mov.interpolate({ inputRange: [0, 1], outputRange: [a, b] as never });
  const contra = (a: number | string, b: number | string) => Animated.multiply(Animated.subtract(1, batida), ativo).interpolate({ inputRange: [0, 1], outputRange: [a, b] as never });

  // Cada instrumento mexe o corpo de um jeito.
  const pulo = gesto === 'bateria' ? entre(0, -2) : gesto === 'voz' ? entre(0, -3) : entre(0, -5);
  const y = Animated.add(respirar.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }), pulo);
  const corpoGira = gesto === 'voz' ? entre('-4deg', '4deg') : gesto === 'cordas' ? entre('0deg', '3deg') : entre('0deg', '0deg');

  return (
    <Pressable onPress={aoTocar} accessibilityRole="button" style={estilos.musico}
      accessibilityLabel={tr('{0}, {1}. Toque para {2}.', pessoa.nome, pessoa.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i as keyof typeof FUNCAO_DO_INSTRUMENTO] ?? i).join(' e ') || tr('sem instrumento'), tocando ? tr('parar') : tr('tocar'))}>
      {tocando && (
        <Animated.Text style={[estilos.nota, {
          opacity: nota.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.8, 0] }),
          transform: [{ translateY: nota.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) },
            { translateX: nota.interpolate({ inputRange: [0, 1], outputRange: [0, gesto === 'voz' ? -10 : 10] }) }],
        }]}>{gesto === 'voz' ? '♫' : '♪'}</Animated.Text>
      )}
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: y }, { rotate: corpoGira }] }}>
        <Avatar nome={pessoa.nome} pixel={pessoa.avatar} tamanho={44} />
        <Svg width={44} height={30} viewBox="0 0 22 15" aria-hidden {...NITIDO}>
          <Rect x={5} y={0} width={12} height={9} fill={cor} />
          <Rect x={2} y={1} width={3} height={7} fill={cor} />
          <Rect x={17} y={1} width={3} height={7} fill={cor} />
          <Rect x={6} y={9} width={4} height={6} fill={ESCURO} />
          <Rect x={12} y={9} width={4} height={6} fill={ESCURO} />
        </Svg>

        {gesto === 'cordas' && (
          <>
            <Animated.View style={[estilos.cordas, { transform: [{ rotate: entre('-22deg', '-16deg') }] }]}><Cordas tipo={tipoCordas} /></Animated.View>
            {/* mão que palheta: desce e sobe a cada batida */}
            <Animated.View style={[estilos.mao, { backgroundColor: cor, left: 12, top: 54, transform: [{ translateY: entre(-4, 5) }] }]} />
          </>
        )}

        {gesto === 'teclado' && (
          <View style={estilos.teclado}>
            <Animated.View style={[estilos.mao, { backgroundColor: cor, left: 10, top: -5, transform: [{ translateY: entre(0, 3) }] }]} />
            <Animated.View style={[estilos.mao, { backgroundColor: cor, right: 10, top: -5, transform: [{ translateY: contra(0, 3) }] }]} />
            <Svg width={60} height={16} viewBox="0 0 30 8" aria-hidden {...NITIDO}>
              <Rect x={0} y={0} width={30} height={8} fill={ESCURO} />
              <Rect x={1} y={1} width={28} height={4} fill="#F4F1FA" />
              {[3, 6, 11, 14, 17, 22, 25].map((x) => <Rect key={x} x={x} y={1} width={1.4} height={2.4} fill={ESCURO} />)}
              <Rect x={3} y={6} width={2} height={2} fill={ESCURO} /><Rect x={25} y={6} width={2} height={2} fill={ESCURO} />
            </Svg>
          </View>
        )}

        {gesto === 'bateria' && (
          <View style={estilos.bateria}>
            {/* baquetas alternadas */}
            <Animated.View style={[estilos.baqueta, { left: 8, transform: [{ rotate: entre('-35deg', '15deg') }] }]} />
            <Animated.View style={[estilos.baqueta, { right: 8, transform: [{ rotate: contra('35deg', '-15deg') }] }]} />
            <Animated.View style={[estilos.prato, { transform: [{ rotate: contra('-12deg', '6deg') }] }]} />
            <Animated.View style={{ transform: [{ scale: entre(1, 1.08) }] }}>
              <Svg width={64} height={30} viewBox="0 0 32 15" aria-hidden {...NITIDO}>
                <Rect x={1} y={2} width={8} height={4} fill="#D9D4E8" /><Rect x={1} y={6} width={8} height={1} fill={ESCURO} />
                <Rect x={10} y={2} width={12} height={12} fill="#F4F1FA" />
                <Rect x={11} y={3} width={10} height={10} fill={cor} />
                <Rect x={14} y={6} width={4} height={4} fill="#F4F1FA" />
                <Rect x={23} y={4} width={8} height={4} fill="#D9D4E8" /><Rect x={23} y={8} width={8} height={1} fill={ESCURO} />
                <Rect x={4} y={7} width={1} height={8} fill="#8E87A8" /><Rect x={27} y={9} width={1} height={6} fill="#8E87A8" />
              </Svg>
            </Animated.View>
          </View>
        )}

        {gesto === 'voz' && (
          <View style={estilos.microfone} pointerEvents="none">
            <View style={estilos.cabecaMic} />
            <View style={estilos.haste} />
            <View style={estilos.peMic} />
          </View>
        )}

        {gesto === 'outro' && (
          <Animated.View style={[estilos.instrumento, { transform: [{ rotate: entre('-8deg', '10deg') }] }]}>
            <IconeInstrumento funcao={funcao} cor="#FFFFFF" tamanho={22} />
          </Animated.View>
        )}
      </Animated.View>
      <Text style={estilos.nome} numberOfLines={1}>{pessoa.nome.split(' ')[0]}</Text>
    </Pressable>
  );
}

/** Cortina vermelha em pixel art, metade de um lado. */
function MeiaCortina({ lado }: { lado: 'esq' | 'dir' }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 90 130" preserveAspectRatio="none" aria-hidden {...NITIDO}>
      <Rect x={0} y={0} width={90} height={130} fill="#A61E3A" />
      {[6, 24, 42, 60, 78].map((x) => <Rect key={x} x={x} y={0} width={6} height={130} fill="#821530" />)}
      {[12, 30, 48, 66, 84].map((x) => <Rect key={x} x={x} y={0} width={2} height={130} fill="#C8385A" />)}
      <Rect x={0} y={124} width={90} height={6} fill="#E8B84A" />
      <Rect x={lado === 'esq' ? 86 : 0} y={0} width={4} height={130} fill="#5E0E22" />
    </Svg>
  );
}

/**
 * Palco do ministério: cortina, luzes, tablado e os músicos em pixel art.
 * A cortina abre quando o palco aparece; tocar num músico faz ele tocar no ritmo do palco;
 * "Luzes" troca a cor dos refletores (prévia da iluminação automática).
 */
export function Palco({ membros, cor, luzes }: {
  membros: MembroDoMinisterio[]; cor: string;
  /** Luz de uma cena (prévia por música). Entra no lugar dos refletores coloridos e do botão "Luzes". */
  luzes?: ReactNode;
}) {
  const [tocando, setTocando] = useState<Set<string>>(new Set());
  const [luz, setLuz] = useState(0);
  const [aberta, setAberta] = useState(false);
  const [fechada, setFechada] = useState(true);
  const [largura, setLargura] = useState(0);
  const brilho = useRef(new Animated.Value(0)).current;
  const batida = useRef(new Animated.Value(0)).current;
  const cortina = useRef(new Animated.Value(0)).current;
  const [l1, l2] = LUZES[luz % LUZES.length]!;
  const todos = tocando.size > 0 && tocando.size === membros.length;
  const alguem = tocando.size > 0;

  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(brilho, { toValue: 1, duration: 1800, useNativeDriver: NATIVO }),
      Animated.timing(brilho, { toValue: 0, duration: 1800, useNativeDriver: NATIVO }),
    ]));
    a.start();
    return () => a.stop();
  }, [brilho]);

  // Uma batida só para o palco inteiro (~130 bpm): todo mundo toca junto.
  useEffect(() => {
    if (!alguem) { batida.stopAnimation(); batida.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(batida, { toValue: 1, duration: 230, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }),
      Animated.timing(batida, { toValue: 0, duration: 230, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO }),
    ]));
    a.start();
    return () => a.stop();
  }, [alguem, batida]);

  // A cortina abre sozinha ao entrar (na hora, se a pessoa pediu menos movimento).
  useEffect(() => {
    let vivo = true;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((menos) => {
      if (!vivo) return;
      if (menos) { cortina.setValue(1); setAberta(true); return; }
      setTimeout(() => { if (vivo) setAberta(true); }, 350);
    });
    return () => { vivo = false; };
  }, [cortina]);

  useEffect(() => {
    if (aberta) setFechada(false); else setTocando(new Set());
    Animated.timing(cortina, { toValue: aberta ? 1 : 0, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVO })
      .start(({ finished }) => { if (finished && !aberta) setFechada(true); });
  }, [aberta, cortina]);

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

  const meia = largura / 2;
  const abrir = (sinal: number) => cortina.interpolate({ inputRange: [0, 1], outputRange: [0, sinal * (meia - 22)] });
  const franzir = cortina.interpolate({ inputRange: [0, 1], outputRange: [1, 0.16] });

  return (
    <View style={estilos.palco} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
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
        {!luzes && [50, 130, 230, 310].map((x, i) => (
          <Rect key={x} x={x - 7} y={14} width={14} height={10} fill={i % 2 ? l2 : l1} />
        ))}
        {!luzes && (
          <>
            <Path d="M50 24 L10 230 L130 230 Z" fill="url(#luz1)" />
            <Path d="M130 24 L90 230 L200 230 Z" fill="url(#luz2)" />
            <Path d="M230 24 L170 230 L280 230 Z" fill="url(#luz1)" />
            <Path d="M310 24 L250 230 L350 230 Z" fill="url(#luz2)" />
          </>
        )}
        {/* tablado */}
        <Rect x={0} y={214} width={360} height={46} fill={TABLADO} />
        <Rect x={0} y={214} width={360} height={4} fill={cor} />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Rect key={i} x={i * 40 + 18} y={226} width={20} height={3} fill="#4E4178" />)}
      </Svg>
      {luzes ?? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: l1,
          opacity: brilho.interpolate({ inputRange: [0, 1], outputRange: [0, alguem ? 0.08 : 0.03] }) }]} />
      )}

      <View style={estilos.cena}>
        {membros.length === 0 && !luzes && <Text style={estilos.vazio}>{tr('Palco vazio. A liderança adiciona os músicos em "Editar ministério".')}</Text>}
        {fileiras.map((f, n) => (
          <View key={n} style={[estilos.fileira, n === 0 && fileiras.length > 1 && estilos.fundo]}>
            {f.map((p) => <Musico key={p.membroId} pessoa={p} cor={cor} batida={batida}
              tocando={tocando.has(p.membroId)} aoTocar={() => alternar(p.membroId)} />)}
          </View>
        ))}
      </View>

      {/* cortina: cada metade desliza para o seu lado e fica franzida na borda */}
      {largura > 0 && (
        <View pointerEvents={aberta ? 'none' : 'auto'} style={StyleSheet.absoluteFill}>
          {(['esq', 'dir'] as const).map((lado) => (
            <Animated.View key={lado} style={[estilos.meiaCortina, { width: meia + 1, [lado === 'esq' ? 'left' : 'right']: 0,
              transform: [{ translateX: abrir(lado === 'esq' ? -1 : 1) }] }]}>
              <Animated.View style={{ flex: 1, transform: [{ scaleX: franzir }],
                transformOrigin: lado === 'esq' ? 'left' : 'right' } as never}>
                <MeiaCortina lado={lado} />
              </Animated.View>
            </Animated.View>
          ))}
          {!aberta && fechada && (
            <Pressable accessibilityRole="button" onPress={() => setAberta(true)} style={estilos.abrirCortina}>
              <Text style={estilos.textoAbrir}>{tr('Toque para abrir')}</Text>
            </Pressable>
          )}
        </View>
      )}
      {/* bambinela fixa no alto */}
      <View pointerEvents="none" style={estilos.bambinela}>
        <Svg width="100%" height={20} viewBox="0 0 360 20" preserveAspectRatio="none" aria-hidden {...NITIDO}>
          <Rect x={0} y={0} width={360} height={12} fill="#821530" />
          {Array.from({ length: 18 }, (_, k) => <Rect key={k} x={k * 20 + 2} y={12} width={16} height={4} fill="#821530" />)}
          <Rect x={0} y={10} width={360} height={2} fill="#E8B84A" />
        </Svg>
      </View>

      <View style={estilos.controles}>
        {membros.length > 0 && aberta && (
          <Pressable accessibilityRole="button" style={estilos.controle}
            onPress={() => setTocando(todos ? new Set() : new Set(membros.map((m) => m.membroId)))}>
            <Text style={estilos.textoControle}>{todos ? tr('■ Parar') : tr('▶ Todos tocam')}</Text>
          </Pressable>
        )}
        {aberta && !luzes && (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Trocar a cor das luzes')} style={estilos.controle} onPress={() => setLuz((l) => l + 1)}>
            <Text style={estilos.textoControle}>{tr('✦ Luzes')}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={aberta ? tr('Fechar a cortina') : tr('Abrir a cortina')} style={estilos.controle}
          onPress={() => setAberta((a) => !a)}>
          <Text style={estilos.textoControle}>{aberta ? tr('▤ Fechar') : tr('▥ Abrir')}</Text>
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
  cordas: { position: 'absolute', top: 46, left: -2 },
  mao: { position: 'absolute', width: 8, height: 8, borderWidth: 1, borderColor: ESCURO },
  teclado: { position: 'absolute', top: 58, alignItems: 'center' },
  bateria: { position: 'absolute', top: 44, alignItems: 'center', width: 64 },
  baqueta: { position: 'absolute', top: -2, width: 3, height: 16, backgroundColor: '#E8D3A8', borderRadius: 1, transformOrigin: 'bottom' } as never,
  prato: { position: 'absolute', top: -4, left: 0, width: 18, height: 3, backgroundColor: '#E8B84A' },
  microfone: { position: 'absolute', top: 30, right: 0, alignItems: 'center' },
  cabecaMic: { width: 8, height: 10, borderRadius: 4, backgroundColor: '#9A94B5', borderWidth: 1, borderColor: ESCURO },
  haste: { width: 2, height: 42, backgroundColor: '#8E87A8' },
  peMic: { width: 16, height: 3, backgroundColor: '#8E87A8' },
  meiaCortina: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  abrirCortina: { position: 'absolute', alignSelf: 'center', bottom: 70, backgroundColor: 'rgba(0,0,0,.45)', borderRadius: 999,
    paddingHorizontal: 16, paddingVertical: 8, borderWidth: 2, borderColor: '#E8B84A' },
  textoAbrir: { color: '#FFFFFF', fontFamily: fontes.textoForte, fontSize: 14 },
  bambinela: { position: 'absolute', top: 0, left: 0, right: 0 },
  instrumento: { position: 'absolute', bottom: 2, right: -2, backgroundColor: 'rgba(0,0,0,.35)', borderRadius: 999, padding: 3 },
  nome: { fontFamily: fontes.textoForte, fontSize: 11, color: '#F2F0FA', marginTop: 3, paddingHorizontal: 6, paddingVertical: 1,
    borderRadius: 999, backgroundColor: 'rgba(0,0,0,.45)', maxWidth: 76 },
  nota: { position: 'absolute', top: -6, right: 6, fontSize: 18, color: '#FFD45C', zIndex: 2 },
  vazio: { color: '#E6E3F5', fontFamily: fontes.textoMedio, textAlign: 'center', padding: espaco.g },
  controles: { position: 'absolute', top: 24, right: 10, zIndex: 3, flexDirection: 'row', gap: 6 },
  controle: { backgroundColor: 'rgba(255,255,255,.14)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  textoControle: { color: '#FFFFFF', fontFamily: fontes.textoForte, fontSize: 12 },
});
