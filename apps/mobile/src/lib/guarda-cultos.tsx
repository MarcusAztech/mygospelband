import { LOCALE, tr } from '@/lib/idioma';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from './api';
import { aulasParaAdiantar, treinosParaAdiantar } from './ensino/adiantar-estudo';
import { hojeEmBrasilia, mesAoLado } from './ensino/mes-de-pratica';
import { rapidosParaAdiantar } from './ensino/pedir-rapido';
import { batidaGuardada } from './ensino/batida-da-musica';
import { cifrasParaAdiantar } from './musicas/adiantar-cifras';
import { buscarLetra } from './musicas/buscar-letra';
import { ligarAppSemInternet, limparCultos, limparVencidas, useCopiaNaTela } from './sem-internet';
import { useSessao } from './sessao';
import { cores, espaco, fontes } from './tema';

const HORA = 60 * 60 * 1000;

/** Com internet, adianta as cifras dos próximos 8 dias, para o culto abrir mesmo onde o sinal não chega. */
export function GuardaCultos() {
  const { token } = useSessao();
  useEffect(ligarAppSemInternet, []);
  useQuery({
    queryKey: ['guardar-cultos', token], enabled: !!token && Platform.OS === 'web', staleTime: HORA, refetchInterval: HORA, retry: false,
    queryFn: async () => {
      const agora = Date.now();
      const ficam: string[] = [];
      for (const igreja of (await api.eu(token!)).igrejas) {
        const { itens } = await api.cultos(token!, igreja.id);
        await api.ministerios(token!, igreja.id);
        for (const c of itens) {
          const em = new Date(c.data).getTime();
          if (em < agora - 12 * HORA || em > agora + 8 * 24 * HORA) continue;
          ficam.push(c.id);
          if (c.repertorio.length === 0) continue;
          await Promise.all([api.letrasDoCulto(token!, igreja.id, c.id), api.partiturasDoCulto(token!, igreja.id, c.id)]);
        }
      }
      await limparCultos(ficam);
      return ficam.length;
    },
  });
  // As mais tocadas também, para quando pedem uma fora da lista. De três em três, para não disputar a internet com a tela.
  useQuery({
    queryKey: ['guardar-cifras', token], enabled: !!token && Platform.OS === 'web', staleTime: 6 * HORA, refetchInterval: 6 * HORA, retry: false,
    queryFn: async () => {
      let guardadas = 0;
      for (const igreja of (await api.eu(token!)).igrejas) {
        const cifras = cifrasParaAdiantar((await api.musicasDaIgreja(token!, igreja.id)).itens);
        for (let i = 0; i < cifras.length; i += 3) {
          const vieram = await Promise.all(cifras.slice(i, i + 3).map((c) => buscarLetra(token!, igreja.id, c.musicaId, c.versaoId)));
          guardadas += vieram.filter(Boolean).length;
        }
      }
      await limparVencidas();
      return guardadas;
    },
  });
  // O estudo: o plano do dia, as próximas aulas das trilhas da pessoa, o treino das músicas dos cultos em que ela está escalada, os treinos rápidos, a revisão, o caderno e o que ela já praticou.
  useQuery({
    queryKey: ['guardar-estudo', token], enabled: !!token && Platform.OS === 'web', staleTime: 6 * HORA, refetchInterval: 6 * HORA, retry: false,
    queryFn: async () => {
      const [{ itens: trilhas }, progresso, eu, rapidos, plano] = await Promise.all([api.trilhas(), api.progresso(token!), api.eu(token!), api.treinosRapidos(token!), api.treinoDoDia(token!)]);
      const pedidos: (() => Promise<unknown>)[] = [...new Set([
        ...plano.itens.flatMap((i) => (i.tipo === 'musica' ? [] : [i.aulaId])), ...aulasParaAdiantar(trilhas, progresso),
      ])].map((id) => () => api.aula(id));
      const agora = Date.now();
      for (const igreja of eu.igrejas) {
        for (const c of (await api.cultos(token!, igreja.id)).itens) {
          const em = new Date(c.data).getTime();
          if (em < agora - 12 * HORA || em > agora + 8 * 24 * HORA) continue;
          pedidos.push(...treinosParaAdiantar(c, eu).map(({ musicaId, instrumento }) => () =>
            api.treino(token!, igreja.id, c.id, musicaId, instrumento, batidaGuardada(musicaId, instrumento))));
        }
      }
      const mes = hojeEmBrasilia(agora).slice(0, 7);
      pedidos.push(() => api.mesDePratica(token!, mes), () => api.mesDePratica(token!, mesAoLado(mes, -1)), () => api.revisaoRapida(token!), () => api.caderno(token!), () => api.pontosDaPratica(token!), () => api.conquistas(token!), () => api.evolucaoDosTreinos(token!));
      // Por último: aulas e músicas do culto importam mais, e são muitos.
      pedidos.push(() => api.dicionario(), () => api.minhaVoz(token!), ...rapidosParaAdiantar(rapidos.itens).map((pedir) => () => pedir(token!)));
      // De três em três; o que falhar fica para a próxima, sem segurar o resto.
      for (let i = 0; i < pedidos.length; i += 3) await Promise.allSettled(pedidos.slice(i, i + 3).map((pedir) => pedir()));
      return pedidos.length;
    },
  });
  return null;
}

export function FaixaSemInternet() {
  const em = useCopiaNaTela();
  const cliente = useQueryClient();
  const usandoCopia = em !== null;
  // Quem abriu o app já sem sinal não recebe o aviso de "voltou" do react-query: tenta de novo por conta própria.
  useEffect(() => {
    if (!usandoCopia || Platform.OS !== 'web') return;
    const tentar = () => void cliente.refetchQueries({ type: 'active' });
    const relogio = setInterval(tentar, 20_000);
    window.addEventListener('online', tentar);
    return () => { clearInterval(relogio); window.removeEventListener('online', tentar); };
  }, [usandoCopia, cliente]);
  const margens = useSafeAreaInsets();
  if (em === null) return null;
  return (
    <Text accessibilityRole="alert" style={[estilos.faixa, { paddingTop: margens.top + 6 }]}>
      {tr('Sem internet. Cópia de {0}.', new Date(em).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}
    </Text>
  );
}

const estilos = StyleSheet.create({
  faixa: { paddingBottom: 6, paddingHorizontal: espaco.m, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 13, color: cores.ambarTexto, backgroundColor: cores.ambarClaro },
});
