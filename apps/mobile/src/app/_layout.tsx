import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import '@/lib/convite-instalar';
import { EnviaNotas } from '@/lib/ensino/guardar-nota';
import { FaixaSemInternet, GuardaCultos } from '@/lib/guarda-cultos';
import { MolduraPainel } from '@/lib/painel/moldura';
import { ProvedorSessao } from '@/lib/sessao';
import { ProvedorTema, useTema } from '@/lib/tema-contexto';
import { BotaoVoltar } from '@/lib/voltar';
import { cores } from '@/lib/tema';
import { LOCALE } from '@/lib/idioma';

// Na web, o leitor de tela e o tradutor do navegador precisam saber o idioma da página.
if (typeof document !== 'undefined') document.documentElement.lang = LOCALE;

/** Espaço do botão Voltar e das margens; o título comprido termina em reticências em vez de empurrar a tela. */
const FORA_DO_TITULO = 124;

export default function RaizLayout() {
  const { width } = useWindowDimensions();
  const [cliente] = useState(() => new QueryClient({ defaultOptions: { // Sem internet, a consulta roda mesmo assim: é ela que busca a cópia guardada.
    queries: { retry: 1, networkMode: 'always', refetchOnReconnect: true } } }));
  // Enquanto as fontes não chegam, o texto aparece na fonte do sistema (não trava a tela).
  useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Nunito_400Regular, Nunito_600SemiBold, Nunito_800ExtraBold });
  return (
    <QueryClientProvider client={cliente}>
      <ProvedorSessao>
        <ProvedorTema>
          <BarraDeStatus />
          <GuardaCultos />
          <EnviaNotas />
          <FaixaSemInternet />
          <MolduraPainel>
            <Stack screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: cores.fundo },
              headerStyle: { backgroundColor: cores.fundo },
              headerShadowVisible: false,
              headerBackVisible: false,
              headerLeft: () => <BotaoVoltar />,
              headerTintColor: cores.primariaTexto,
              headerTitleStyle: { fontFamily: 'Fredoka_600SemiBold', color: cores.texto, maxWidth: width - FORA_DO_TITULO } as object,
            }} />
          </MolduraPainel>
        </ProvedorTema>
      </ProvedorSessao>
    </QueryClientProvider>
  );
}

function BarraDeStatus() {
  const { modoAtual } = useTema();
  // Os botões do Android seguem o tema do app, não o do aparelho: sem isso somem no app claro com o celular no escuro.
  const estilo = modoAtual === 'escuro' ? 'light' : 'dark';
  return (
    <>
      <StatusBar style={estilo} />
      <NavigationBar style={estilo} />
    </>
  );
}
