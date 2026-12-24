import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { useImagemTelao } from '@/lib/musicas/imagem-telao';
import { LetraNoTelao, PRETO, useCanalTelao, useTeclado, useTelaAcesa } from '@/lib/musicas/tela-telao';
import { useTelaRemota } from '@/lib/musicas/telao-remoto';
import { useSessao } from '@/lib/sessao';
import type { TelaTelao } from '@/lib/musicas/telao';

/** Janela do projetor: só a letra. Quem manda é a janela de controle ou, pela internet, o celular; um clique liga a tela cheia. */
export default function SaidaTelao() {
  const { culto, igrejaId } = useLocalSearchParams<{ culto: string; igrejaId?: string }>();
  const { token } = useSessao();
  const [tela, setTela] = useState<TelaTelao | null>(null);
  const enviar = useCanalTelao(culto ?? '', (r) => { if (r.tipo === 'tela') setTela(r.tela); });
  useEffect(() => { enviar({ tipo: 'cheguei' }); }, [culto]);
  useTeclado((comando) => { if (comando !== 'sair') enviar({ tipo: 'comando', comando }); });
  useTelaRemota({ token, igrejaId, cultoId: culto }, setTela);
  const imagem = useImagemTelao(token, igrejaId, tela);
  useTelaAcesa();
  return (
    <Pressable accessibilityLabel={tr('Telão. Toque para usar a tela cheia.')} style={{ flex: 1, backgroundColor: PRETO }}
      onPress={() => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); }}>
      <Stack.Screen options={{ headerShown: false, title: tr('Telão') }} />
      <LetraNoTelao tela={tela} imagem={imagem} />
    </Pressable>
  );
}
