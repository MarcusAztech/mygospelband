import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { LetraNoTelao, PRETO, useCanalTelao, useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import type { TelaTelao } from '@/lib/musicas/telao';

/** Janela do projetor: só a letra. Quem manda é a janela de controle; um clique liga a tela cheia. */
export default function SaidaTelao() {
  const { culto } = useLocalSearchParams<{ culto: string }>();
  const [tela, setTela] = useState<TelaTelao | null>(null);
  const enviar = useCanalTelao(culto ?? '', (r) => { if (r.tipo === 'tela') setTela(r.tela); });
  useEffect(() => { enviar({ tipo: 'cheguei' }); }, [culto]);
  useTeclado((comando) => { if (comando !== 'sair') enviar({ tipo: 'comando', comando }); });
  useTelaAcesa();
  return (
    <Pressable accessibilityLabel="Telão. Toque para usar a tela cheia." style={{ flex: 1, backgroundColor: PRETO }}
      onPress={() => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); }}>
      <Stack.Screen options={{ headerShown: false, title: 'Telão' }} />
      <LetraNoTelao tela={tela} />
    </Pressable>
  );
}
