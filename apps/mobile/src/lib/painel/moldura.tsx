import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useGlobalSearchParams, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { api } from '../api';
import { useIgreja } from '../igreja-atual';
import { cores, espaco, fontes, raio } from '../tema';
import { itemAtivo, LARGURA_DO_PAINEL, MENU, segueNoPainel, type ItemDoMenu } from './dados';

/** Vale só para esta aba do navegador: recarregar a página não tira a pessoa do painel. */
const CHAVE = 'mgb.painel';
const naAba = () => (Platform.OS === 'web' && typeof sessionStorage !== 'undefined' ? sessionStorage : null);

/** Põe o menu lateral ao lado das telas enquanto a liderança está no painel. Fora dele, não muda nada. */
export function MolduraPainel({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const { width } = useWindowDimensions();
  const [antes, setAntes] = useState(() => naAba()?.getItem(CHAVE) === '1');
  const noPainel = segueNoPainel(antes, caminho);
  if (noPainel !== antes) setAntes(noPainel);
  useEffect(() => { naAba()?.setItem(CHAVE, noPainel ? '1' : '0'); }, [noPainel]);
  // O menu entra e sai ao lado da pilha de telas, que fica sempre no mesmo lugar da árvore (não perde o que está aberto).
  return (
    <View style={estilos.moldura}>
      {noPainel && width >= LARGURA_DO_PAINEL ? <MenuLateral caminho={caminho} /> : null}
      <View key="telas" style={estilos.telas}>{children}</View>
    </View>
  );
}

/** Itens do menu; o do plano só aparece quando este servidor cobra. */
function useItens() {
  const params = useGlobalSearchParams<{ igrejaId?: string }>();
  const [ultima, setUltima] = useState<string | undefined>(undefined);
  const pedida = typeof params.igrejaId === 'string' ? params.igrejaId : undefined;
  if (pedida && pedida !== ultima) setUltima(pedida);
  const ctx = useIgreja(pedida ?? ultima);
  const plano = useQuery({
    queryKey: ['assinatura', ctx.igrejaId], queryFn: () => api.assinatura(ctx.token!, ctx.igrejaId!),
    enabled: Platform.OS === 'web' && !!ctx.token && !!ctx.igrejaId && ctx.lider,
  });
  const grupos = MENU.map((g) => (g.titulo === 'Igreja' && plano.data?.ligada
    ? { ...g, itens: [...g.itens, { rotulo: tr('Plano e assinatura'), rota: '/plano' }] } : g));
  return { ...ctx, grupos };
}

const destino = (rota: string, igrejaId: string | null) => ({ pathname: rota, params: igrejaId ? { igrejaId } : {} }) as unknown as Href;

function MenuLateral({ caminho }: { caminho: string }) {
  const router = useRouter();
  const { igreja, igrejaId, lider, grupos } = useItens();
  if (!lider) return null;
  return (
    <View style={estilos.menu} role="navigation" aria-label={tr('Menu do painel')}>
      <ScrollView contentContainerStyle={estilos.conteudoMenu}>
        <View style={{ paddingHorizontal: espaco.p + 4, gap: 2 }}>
          <Text style={estilos.marca}>{tr('MyGospelBand')}</Text>
          <Text style={estilos.igreja} numberOfLines={2}>{igreja?.nome}</Text>
        </View>
        {grupos.map((g) => (
          <View key={g.titulo ?? 'inicio'} style={{ gap: 2 }}>
            {g.titulo && <Text style={estilos.grupo}>{g.titulo}</Text>}
            {g.itens.map((i) => (
              <Item key={i.rota} item={i} ativo={itemAtivo(i, caminho)} aoAbrir={() => router.navigate(destino(i.rota, igrejaId))} />
            ))}
          </View>
        ))}
      </ScrollView>
      <Pressable accessibilityRole="link" onPress={() => router.navigate('/')} style={estilos.voltar}>
        <Text style={estilos.textoVoltar}>{tr('‹ Voltar para o app')}</Text>
      </Pressable>
    </View>
  );
}

function Item({ item, ativo, aoAbrir }: { item: ItemDoMenu; ativo: boolean; aoAbrir: () => void }) {
  return (
    <Pressable accessibilityRole="link" aria-current={ativo ? 'page' : undefined} onPress={aoAbrir}
      style={({ pressed }) => [estilos.item, ativo && estilos.itemAtivo, pressed && { opacity: 0.7 }]}>
      <Text style={[estilos.textoItem, ativo && estilos.textoAtivo]}>{item.rotulo}</Text>
    </Pressable>
  );
}

/** Em tela estreita o menu vira uma fileira que rola de lado, no topo das telas do painel. */
export function MenuEstreito() {
  const router = useRouter();
  const caminho = usePathname();
  const { igrejaId, grupos } = useItens();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} role="navigation" aria-label={tr('Menu do painel')} style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: espaco.pp }}>
      <Pressable accessibilityRole="link" onPress={() => router.navigate('/')} style={estilos.item}>
        <Text style={estilos.textoItem}>{tr('‹ App')}</Text>
      </Pressable>
      {grupos.flatMap((g) => g.itens).map((i) => (
        <Item key={i.rota} item={i} ativo={itemAtivo(i, caminho)} aoAbrir={() => router.navigate(destino(i.rota, igrejaId))} />
      ))}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  moldura: { flex: 1, flexDirection: 'row', backgroundColor: cores.fundo },
  telas: { flex: 1, minWidth: 0 },
  menu: { width: 236, backgroundColor: cores.barra, borderRightWidth: 1, borderRightColor: cores.linha },
  conteudoMenu: { paddingVertical: espaco.g, paddingHorizontal: espaco.p + 4, gap: espaco.m },
  marca: { fontFamily: fontes.tituloForte, fontSize: 18, color: cores.primariaTexto },
  igreja: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  grupo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, paddingHorizontal: espaco.p + 4, paddingBottom: 2 },
  item: { minHeight: 40, justifyContent: 'center', paddingHorizontal: espaco.p + 4, borderRadius: raio.campo - 4 },
  itemAtivo: { backgroundColor: cores.primariaClara },
  textoItem: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  textoAtivo: { fontFamily: fontes.textoForte, color: cores.primariaTexto },
  voltar: { padding: espaco.m, borderTopWidth: 1, borderTopColor: cores.linha },
  textoVoltar: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
});
