import { tr, LOCALE } from '@/lib/idioma';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useIgreja } from '../igreja-atual';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { LARGURA_DO_PAINEL } from './dados';
import { MenuEstreito } from './moldura';

export function usePainel() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const ctx = useIgreja(params.igrejaId);
  return { ...ctx, pronto: !!ctx.token && !!ctx.igrejaId && ctx.lider };
}

/** Tela larga do painel. Cuida de quem não entrou, de quem não é da liderança e de quem tem mais de uma igreja. */
export function TelaPainel({ titulo, subtitulo, acoes, children }: { titulo: string; subtitulo?: string; acoes?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { token, carregando, lider, igrejas, igrejaId } = usePainel();
  const estreita = width < LARGURA_DO_PAINEL;
  const geridas = igrejas.filter((i) => i.papel === 'lider' || i.papel === 'admin');
  return (
    <ScrollView style={{ flex: 1, backgroundColor: cores.fundo }} contentContainerStyle={[estilos.conteudo, { padding: estreita ? espaco.m : espaco.gg }]}>
      <Stack.Screen options={{ title: tr('{0} · Painel', titulo) }} />
      {estreita && lider && <MenuEstreito />}
      <View style={estilos.topo}>
        <View style={{ flexGrow: 1, flexShrink: 1, gap: 2 }}>
          <Text style={estilos.titulo} accessibilityRole="header">{titulo}</Text>
          {subtitulo && <Texto suave>{subtitulo}</Texto>}
        </View>
        {lider && acoes && <View style={estilos.acoes}>{acoes}</View>}
      </View>
      {lider && geridas.length > 1 && (
        <Pilulas opcoes={geridas.map((i) => ({ valor: i.id, rotulo: i.nome }))} valor={igrejaId} aoEscolher={(id) => router.setParams({ igrejaId: id })} />
      )}
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !token && (
        <Cartao titulo={tr('Entre para abrir o painel')}>
          <Texto>{tr('O painel usa a mesma conta do app.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!carregando && token && !lider && (
        <Cartao titulo={tr('O painel é da liderança')}>
          <Texto>{geridas.length ? tr('Nesta igreja você não é da liderança. Abra o painel pela igreja que você lidera.') : tr('Suas escalas, músicas e aulas estão no app.')}</Texto>
          <Botao titulo={geridas.length ? tr('Abrir a igreja que eu lidero') : tr('Ir para o app')}
            onPress={() => (geridas.length ? router.setParams({ igrejaId: geridas[0]!.id }) : router.replace('/'))} />
        </Cartao>
      )}
      {lider && children}
    </ScrollView>
  );
}

export interface Coluna<T> {
  titulo: string;
  /** Fatia da largura que sobra; sem ela, a coluna divide por igual. */
  peso?: number;
  aDireita?: boolean;
  celula: (linha: T) => ReactNode;
}

/** Tabela que rola de lado quando não cabe. Cada linha tem um link na primeira coluna. */
export function Tabela<T>({ nome, colunas, linhas, chave, larguraMinima = 720 }: {
  nome: string; colunas: Coluna<T>[]; linhas: T[]; chave: (l: T) => string; larguraMinima?: number;
}) {
  const estiloDa = (c: Coluna<T>) => [estilos.celula, { flex: c.peso ?? 1 }, c.aDireita && { alignItems: 'flex-end' as const }];
  return (
    <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
      <View role="table" aria-label={nome} style={{ minWidth: larguraMinima, flex: 1 }}>
        <View role="row" style={estilos.linha}>
          {colunas.map((c) => (
            <View key={c.titulo} role="columnheader" style={estiloDa(c)}><Text style={estilos.cabeca}>{c.titulo}</Text></View>
          ))}
        </View>
        {linhas.map((l) => (
          <View key={chave(l)} role="row" style={[estilos.linha, estilos.comBorda]}>
            {colunas.map((c) => <View key={c.titulo} role="cell" style={estiloDa(c)}>{c.celula(l)}</View>)}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export function LinkDaTabela({ titulo, detalhe, aoAbrir }: { titulo: string; detalhe?: string | null; aoAbrir: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={aoAbrir} style={({ pressed }) => [estilos.link, pressed && { opacity: 0.7 }]}>
      <Text style={estilos.textoLink}>{titulo}</Text>
      {!!detalhe && <Texto suave>{detalhe}</Texto>}
    </Pressable>
  );
}

/** Um número com o que ele quer dizer. */
export function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <View style={estilos.numero}>
      <Cartao>
        <Texto suave>{rotulo}</Texto>
        <Text style={estilos.valor}>{valor}</Text>
        <Texto suave>{detalhe}</Texto>
      </Cartao>
    </View>
  );
}

/** Colunas lado a lado que descem uma para baixo da outra quando não cabem. */
export function LadoALado({ children }: { children: ReactNode }) {
  return <View style={estilos.lado}>{children}</View>;
}
export function Parte({ children, base, peso = 1 }: { children: ReactNode; base: number; peso?: number }) {
  return <View style={{ flexGrow: peso, flexShrink: 1, flexBasis: base, minWidth: 0, maxWidth: '100%', gap: espaco.m }}>{children}</View>;
}

export const diaMes = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });

const estilos = StyleSheet.create({
  conteudo: { width: '100%', maxWidth: 1320, alignSelf: 'center', gap: espaco.m },
  topo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.m },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, maxWidth: '100%' },
  titulo: { fontFamily: fontes.titulo, fontSize: 28, color: cores.texto, letterSpacing: -0.5 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 44 },
  comBorda: { borderTopWidth: 1, borderTopColor: cores.linha, minHeight: 56 },
  celula: { minWidth: 0, justifyContent: 'center', paddingVertical: espaco.pp },
  cabeca: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  link: { minHeight: 44, justifyContent: 'center' },
  textoLink: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
  numero: { flexGrow: 1, flexBasis: 150 },
  valor: { fontFamily: fontes.tituloForte, fontSize: 32, color: cores.texto, lineHeight: 38 },
  lado: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: espaco.m },
});
