import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useGlobalSearchParams, usePathname, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from './api';
import { passoDaEntrada } from './entrada';
import { useSessao } from './sessao';
import { cores } from './tema';

/** Fica por cima das telas e manda para o login ou para o nivelamento antes de mostrar o que não é a hora. */
export function Porta() {
  const router = useRouter();
  const rota = useSegments() as string[];
  const caminho = usePathname();
  const parametros = useGlobalSearchParams();
  const pronta = !!useRootNavigationState()?.key;
  const { token, carregando, entradaFeita, concluirEntrada } = useSessao();
  const cliente = useQueryClient();
  const passo = carregando ? null : passoDaEntrada({ rota, logado: !!token, entradaFeita });
  const jaEntrou = useRef(false);

  const progresso = useQuery({
    queryKey: ['progresso', 'entrada', token],
    queryFn: () => api.progresso(token!),
    enabled: passo === 'perguntar-nivel' && !!token,
  });
  const semNivel = progresso.data?.niveis.length === 0;

  useEffect(() => {
    if (token) jaEntrou.current = true;
    // Quem entrar depois neste aparelho não pode ver o progresso de quem saiu.
    else if (!carregando) cliente.removeQueries({ queryKey: ['progresso'] });
  }, [token, carregando, cliente]);

  useEffect(() => {
    if (!pronta) return;
    if (passo === 'login') {
      // Abriu por um link sem estar logado: depois do login volta para ele. Depois de "Sair", vai para o início.
      const resto = Object.entries(parametros)
        .filter(([, v]) => typeof v === 'string' && !caminho.split('/').includes(v))
        .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join('&');
      const voltar = !jaEntrou.current && caminho !== '/' ? `${caminho}${resto ? `?${resto}` : ''}` : undefined;
      if (router.canDismiss()) router.dismissAll();
      router.replace({ pathname: '/entrar', params: voltar ? { voltar } : {} });
    } else if (passo === 'perguntar-nivel') {
      if (semNivel) router.replace('/nivelamento?entrada=1' as Href);
      else if (progresso.data) void concluirEntrada();
    }
    // Sem internet (erro) a pessoa segue para o app e a pergunta fica para a próxima vez.
  }, [pronta, passo, semNivel, progresso.data, caminho, parametros, router, concluirEntrada]);

  const cobrir = passo === null || passo === 'login' || (passo === 'perguntar-nivel' && !progresso.isError);
  return cobrir ? <View style={estilos.capa}><ActivityIndicator color={cores.primaria} /></View> : null;
}

const estilos = StyleSheet.create({
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo },
});
