import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { Icone } from '@/lib/icones';
import { cores, fontes } from '@/lib/tema';

type NomeIcone = Parameters<typeof Icone>[0]['nome'];

function iconeDaAba(nome: NomeIcone) {
  return function IconeAba({ color, focused }: { color: unknown; focused: boolean }) {
    return (
      <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: 999, backgroundColor: focused ? cores.primariaClara : 'transparent' }}>
        <Icone nome={nome} cor={typeof color === 'string' ? color : cores.textoSuave} />
      </View>
    );
  };
}

/** Barra do app igual ao protótipo: Hoje, Escola, Músicas, Ministério, Perfil (pílula na aba ativa). */
export default function AbasLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.primariaTexto,
        tabBarInactiveTintColor: cores.textoSuave,
        tabBarLabelStyle: { fontFamily: fontes.textoForte, fontSize: 11 },
        tabBarStyle: { backgroundColor: cores.barra, borderTopColor: cores.linha, height: 64, paddingTop: 6 },
        sceneStyle: { backgroundColor: cores.fundo },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Hoje', tabBarIcon: iconeDaAba('hoje') }} />
      <Tabs.Screen name="escola" options={{ title: 'Escola', tabBarIcon: iconeDaAba('escola') }} />
      <Tabs.Screen name="musicas" options={{ title: 'Músicas', tabBarIcon: iconeDaAba('musicas') }} />
      <Tabs.Screen name="ministerio" options={{ title: 'Ministério', tabBarIcon: iconeDaAba('ministerio') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: iconeDaAba('perfil') }} />
    </Tabs>
  );
}
