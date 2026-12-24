import { tr, LOCALE } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { nomeDoEvento } from '@/lib/evento';
import { useIgreja } from '@/lib/igreja-atual';
import { fraseDoHistorico, mesCurto } from '@/lib/meu-historico-dados';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const PERIODOS = [
  { valor: '90', rotulo: tr('3 meses') },
  { valor: '180', rotulo: tr('6 meses') },
  { valor: '365', rotulo: tr('12 meses') },
] as const;
type Periodo = (typeof PERIODOS)[number]['valor'];

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, {
  timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit',
});
const RESPOSTA = { confirmado: '✓ confirmou', pendente: tr('⏳ sem resposta'), recusado: tr('✗ não pôde') } as const;

/** O que eu já toquei na igreja: vezes, funções, meses, músicas e encontros. */
export default function MeuHistorico() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const [periodo, setPeriodo] = useState<Periodo>('180');
  const rotulo = PERIODOS.find((p) => p.valor === periodo)!.rotulo;
  const h = useQuery({
    queryKey: ['meu-historico', igrejaId, periodo],
    queryFn: () => api.meuHistoricoEscala(token!, igrejaId!, Number(periodo)),
    enabled: !!token && !!igrejaId,
  });
  const d = h.data;
  const maximo = Math.max(1, ...(d?.porMes.map((m) => m.vezes) ?? [1]));

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Meu histórico'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <Pilulas opcoes={[...PERIODOS]} valor={periodo} aoEscolher={setPeriodo} />
      {h.isError && <Texto>{h.error.message}</Texto>}
      {d && <TicoDiz humor="sorrindo">{fraseDoHistorico(d, rotulo)}</TicoDiz>}
      {d && (d.vezes > 0 || d.recusou > 0) && (
        <>
          <Cartao titulo={tr('Em números')}>
            <View style={estilos.numeros}>
              <Numero valor={d.vezes} rotulo={d.vezes === 1 ? tr('vez tocando') : tr('vezes tocando')} />
              {(d.veio > 0 || d.faltou > 0) && <Numero valor={d.veio} rotulo={d.veio === 1 ? tr('presença na chamada') : tr('presenças na chamada')} />}
              {d.recusou > 0 && <Numero valor={d.recusou} rotulo={d.recusou === 1 ? tr('vez não pôde') : tr('vezes não pôde')} />}
            </View>
            <View style={estilos.etiquetas}>
              {d.funcoes.map((f) => <Etiqueta key={f.funcao}>{`${tr(f.funcao)}: ${f.vezes}`}</Etiqueta>)}
            </View>
          </Cartao>
          <Cartao titulo={tr('Por mês')}>
            <View style={estilos.grafico} accessibilityRole="image"
              accessibilityLabel={d.porMes.map((m) => `${mesCurto(m.mes, true)}: ${m.vezes}`).join(', ')}>
              {d.porMes.map((m) => (
                <View key={m.mes} style={estilos.coluna}>
                  <Text style={estilos.valor}>{m.vezes > 0 ? m.vezes : ''}</Text>
                  <View style={estilos.trilho}>
                    <View style={[estilos.barra, { height: `${(m.vezes / maximo) * 100}%` }]} />
                  </View>
                  <Text style={estilos.mes}>{mesCurto(m.mes)}</Text>
                </View>
              ))}
            </View>
          </Cartao>
          {d.musicas.length > 0 && (
            <Cartao titulo={tr('Músicas que você mais tocou')}>
              {d.musicas.map((m, i) => (
                <Pressable key={m.musicaId} accessibilityRole="link" style={estilos.musica}
                  onPress={() => router.push({ pathname: '/musica/[id]', params: { id: m.musicaId, igrejaId: igrejaId! } })}>
                  <Text style={estilos.posicao}>{i + 1}</Text>
                  <Text style={estilos.titulo} numberOfLines={1}>{m.titulo}</Text>
                  <Text style={estilos.meta}>{m.vezes === 1 ? tr('1 vez') : tr('{0} vezes', m.vezes)}</Text>
                </Pressable>
              ))}
            </Cartao>
          )}
          <Cartao titulo={tr('Encontros')}>
            {d.encontros.map((e) => (
              <View key={e.cultoId} style={estilos.encontro}>
                <Text style={estilos.titulo}>{`${dataCurta(e.data)} · ${nomeDoEvento(e)}`}</Text>
                <Text style={estilos.meta}>
                  {[e.funcoes.map((f) => tr(f)).join(', '), RESPOSTA[e.confirmacao], e.presente === true ? tr('veio') : e.presente === false ? tr('faltou') : null]
                    .filter(Boolean).join(' · ')}
                </Text>
              </View>
            ))}
          </Cartao>
        </>
      )}
    </Tela>
  );
}

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <View style={estilos.numero}>
      <Text style={estilos.grande}>{valor}</Text>
      <Text style={estilos.meta}>{rotulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  numeros: { flexDirection: 'row', gap: espaco.g, flexWrap: 'wrap' },
  numero: { alignItems: 'flex-start' },
  grande: { fontFamily: fontes.titulo, fontSize: 32, color: cores.primariaTexto },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  grafico: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 140 },
  coluna: { flex: 1, alignItems: 'center', gap: 4, height: '100%' },
  valor: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.textoSuave, minHeight: 14 },
  trilho: { flex: 1, width: '70%', justifyContent: 'flex-end', borderRadius: raio.campo, backgroundColor: cores.campoBorda, overflow: 'hidden' },
  barra: { width: '100%', borderRadius: raio.campo, backgroundColor: cores.primaria },
  mes: { fontFamily: fontes.textoMedio, fontSize: 10, color: cores.textoSuave },
  musica: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 40 },
  posicao: { width: 22, fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  titulo: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  meta: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  encontro: { gap: 2, paddingVertical: 4 },
});
