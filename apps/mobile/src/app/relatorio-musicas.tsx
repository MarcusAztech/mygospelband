import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { baixar } from '@/lib/baixar';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Fila } from '@/lib/musicas/campos-musica';
import { EquilibrioDoRepertorio } from '@/lib/musicas/equilibrio-cartao';
import { autoresTocados, dia, nomeDoArquivo, planilhaDosAutores, planilha, resumoDoRelatorio, textoVezes } from '@/lib/musicas/relatorio';
import { Pilulas } from '@/lib/pilulas';
import { PERIODOS } from '@/lib/relatorio-escala';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 50;
const POUCOS_AUTORES = 5;

/** O que a igreja tocou no período, para variar o repertório e prestar contas de direitos autorais. */
export default function TelaRelatorioMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]['valor']>('90');
  const [mostrar, setMostrar] = useState(PAGINA);
  const rel = useQuery({
    queryKey: ['relatorio-musicas', igrejaId, periodo],
    queryFn: () => api.relatorioMusicas(token!, igrejaId!, Number(periodo)),
    enabled: !!token && !!igrejaId,
  });
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const r = rel.data;
  const autores = r ? autoresTocados(r) : [];
  const [todosAutores, setTodosAutores] = useState(false);
  const maximo = r?.musicas[0]?.vezes ?? 1;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('O que mais tocou'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      <Pilulas opcoes={[...PERIODOS]} valor={periodo} aoEscolher={(p) => { setPeriodo(p); setMostrar(PAGINA); }} />
      {rel.isLoading && <ActivityIndicator color={cores.primaria} />}
      {rel.isError && <Texto>{rel.error.message}</Texto>}
      {r && <TicoDiz>{resumoDoRelatorio(r)}</TicoDiz>}
      {r && r.musicas.length > 0 && (
        <>
          {Platform.OS === 'web' && <Botao secundario titulo={tr('Baixar a planilha')} onPress={() => baixar(planilha(r), nomeDoArquivo(r))} />}
          {r.musicas.some((m) => m.autores.length === 0) && (
            <Botao secundario titulo={tr('Completar os autores')} onPress={() => router.push({ pathname: '/musicas-completar', params: { igrejaId: igrejaId! } })} />
          )}
          <Cartao titulo={tr('Músicas')}>
            {r.musicas.slice(0, mostrar).map((m) => (
              <Pressable key={m.musicaId} accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', m.titulo)} style={estilos.linha}
                onPress={() => router.push({ pathname: '/musica/[id]', params: { id: m.musicaId, igrejaId: igrejaId! } })}>
                <View style={estilos.topo}>
                  <Text style={estilos.nome}>{m.titulo}</Text>
                  <Text style={estilos.vezes}>{textoVezes(m.vezes)}</Text>
                </View>
                <View style={estilos.trilho}><View style={[estilos.barra, { width: `${(m.vezes / maximo) * 100}%` }]} /></View>
                <Text style={estilos.meta}>
                  {[m.autores.join(', ') || tr('Sem autor'), tr('última: {0}', dia(m.ultimaVez)), m.ultimoTom && tr('tom {0}', m.ultimoTom)].filter(Boolean).join(' · ')}
                </Text>
              </Pressable>
            ))}
          </Cartao>
          {r.musicas.length > mostrar && <Botao secundario titulo={tr('Mostrar mais')} onPress={() => setMostrar((n) => n + PAGINA)} />}
          {autores.length > 0 && (
            <Cartao titulo={tr('De quem a igreja mais toca')}>
              {(todosAutores ? autores : autores.slice(0, POUCOS_AUTORES)).map((a) => (
                <View key={a.nome} style={estilos.linha}>
                  <View style={estilos.topo}>
                    <Text style={estilos.nome}>{a.nome}</Text>
                    <Text style={estilos.vezes}>{textoVezes(a.vezes)}</Text>
                  </View>
                  <Text style={estilos.meta} numberOfLines={2}>{a.titulos.join(', ')}</Text>
                </View>
              ))}
              <Fila>
                {autores.length > POUCOS_AUTORES && <Acao titulo={todosAutores ? tr('Mostrar menos') : tr('Ver todos ({0})', autores.length)} aoTocar={() => setTodosAutores((t) => !t)} />}
                {Platform.OS === 'web' && <Acao titulo={tr('Baixar por autor')} aoTocar={() => baixar(planilhaDosAutores(r), nomeDoArquivo(r).replace('musicas-tocadas', 'autores'))} />}
              </Fila>
            </Cartao>
          )}
        </>
      )}
      {musicas.data && igrejaId && <EquilibrioDoRepertorio musicas={musicas.data.itens} igrejaId={igrejaId} />}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { gap: 4, paddingVertical: 4 },
  topo: { flexDirection: 'row', alignItems: 'baseline', gap: espaco.p },
  nome: { flex: 1, fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  vezes: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.campoBorda, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
  meta: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
