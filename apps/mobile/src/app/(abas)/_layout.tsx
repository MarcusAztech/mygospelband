import { tr } from '@/lib/idioma';
import { Tabs } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icone } from '@/lib/icones';
import { menosMovimento, useMenosMovimento } from '@/lib/movimento/menos';
import { cores, fontes } from '@/lib/tema';

type NomeIcone = Parameters<typeof Icone>[0]['nome'];

function iconeDaAba(nome: NomeIcone) {
  return function IconeAba({ color, focused }: { color: unknown; focused: boolean }) {
    // A pílula abre do meio e o ícone dá um pulinho ao chegar na aba.
    const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
    useEffect(() => {
      const a = menosMovimento() ? Animated.timing(v, { toValue: focused ? 1 : 0, duration: 0, useNativeDriver: Platform.OS !== 'web' })
        : Animated.spring(v, { toValue: focused ? 1 : 0, friction: 6, tension: 140, useNativeDriver: Platform.OS !== 'web' });
      a.start();
      return () => a.stop();
    }, [focused, v]);
    return (
      <View style={{ paddingHorizontal: 14, paddingVertical: 3 }}>
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 999, backgroundColor: cores.primariaClara,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }} />
        <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -4, 0] }) }] }}>
          <Icone nome={nome} cor={typeof color === 'string' ? color : cores.textoSuave} />
        </Animated.View>
      </View>
    );
  };
}

/** O nome da aba usa a largura toda dela: medido justo, em alguns Android saía "H..." e "Pe...". */
function rotuloDaAba({ color, children }: { color: unknown; children: string }) {
  return (
    <Text numberOfLines={1} style={{ alignSelf: 'stretch', textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 11, color: typeof color === 'string' ? color : cores.textoSuave }}>
      {children}
    </Text>
  );
}

/** Barra do app igual ao protótipo: Hoje, Escola, Músicas, Ministério, Perfil (pílula na aba ativa). */
export default function AbasLayout() {
  const menos = useMenosMovimento();
  // A altura fixa precisa somar a margem de baixo, senão a barra entra embaixo dos botões do Android.
  const margens = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: menos ? 'none' : 'shift', // a aba nova vem do lado em que ela está na barra
        tabBarActiveTintColor: cores.primariaTexto,
        tabBarInactiveTintColor: cores.textoSuave,
        tabBarLabel: rotuloDaAba,
        tabBarStyle: { backgroundColor: cores.barra, borderTopColor: cores.linha, height: 64 + margens.bottom, paddingTop: 6, paddingBottom: margens.bottom },
        sceneStyle: { backgroundColor: cores.fundo },
      }}>
      <Tabs.Screen name="index" options={{ title: tr('Hoje'), tabBarIcon: iconeDaAba('hoje') }} />
      <Tabs.Screen name="escola" options={{ title: tr('Escola'), tabBarIcon: iconeDaAba('escola') }} />
      <Tabs.Screen name="musicas" options={{ title: tr('Músicas'), tabBarIcon: iconeDaAba('musicas') }} />
      <Tabs.Screen name="ministerio" options={{ title: tr('Ministério'), tabBarIcon: iconeDaAba('ministerio') }} />
      <Tabs.Screen name="perfil" options={{ title: tr('Perfil'), tabBarIcon: iconeDaAba('perfil') }} />
    </Tabs>
  );
}
