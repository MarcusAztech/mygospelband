import { tr } from '@/lib/idioma';
import { type Href, useRouter } from 'expo-router';
import { Pressable, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cores, fontes } from './tema';

// Botão "voltar" sempre visível no topo. No navegador, quem abre o link direto
// (ou recarrega a página) não tem histórico: aí volta para a tela de origem.
export function BotaoVoltar({ para = '/' }: { para?: Href }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('Voltar')}
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(para))}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingVertical: 6, paddingLeft: 8, paddingRight: 14, marginLeft: 8,
        borderRadius: 999, backgroundColor: pressed ? cores.primariaClara : cores.cartao,
        borderWidth: 2, borderColor: cores.primariaClara,
      })}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path d="M15 5l-7 7 7 7" stroke={cores.primariaTexto} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      {/* Folga na largura: no Android o texto medido justo saía como "Volta". */}
      <Text style={{ fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15, minWidth: 58 }}>{tr('Voltar')}</Text>
    </Pressable>
  );
}
