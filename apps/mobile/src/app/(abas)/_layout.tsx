import { Tabs } from 'expo-router';
import { cores } from '@/lib/tema';

/** Barra do app igual ao protótipo: Hoje, Escola, Músicas, Ministério, Perfil. */
export default function AbasLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.textoSuave,
        headerStyle: { backgroundColor: cores.fundo },
        headerTitleStyle: { color: cores.texto },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Hoje' }} />
      <Tabs.Screen name="escola" options={{ title: 'Escola' }} />
      <Tabs.Screen name="musicas" options={{ title: 'Músicas' }} />
      <Tabs.Screen name="ministerio" options={{ title: 'Ministério' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
