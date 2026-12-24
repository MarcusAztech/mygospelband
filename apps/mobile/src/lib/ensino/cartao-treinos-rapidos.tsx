import { tr } from '@/lib/idioma';
import type { TreinosRapidos } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { cores, espaco, fontes } from '../tema';
import { useTreinosRapidos } from './treino-de-hoje';
import { porAssunto, RAPIDOS, separarTreinos, situacaoDoTreino } from './treinos-rapidos';

/** Na Escola: o treino de agora em cima e os outros por assunto, com o ponto em que a pessoa está em cada um. */
export function CartaoTreinosRapidos() {
  const [abertos, setAbertos] = useState(false);
  const { token } = useSessao();
  const treinos = useTreinosRapidos();
  if (!token) return null;
  const { meus, outros } = separarTreinos(treinos.data?.itens ?? []);
  const agora = meus.find((i) => i.tipo === treinos.data?.sugestao);
  return (
    <Cartao titulo={tr('Treinos rápidos')}>
      <Texto suave>{tr('Poucos minutos cada, com as músicas da sua igreja quando elas têm cifra.')}</Texto>
      {treinos.isPending && <ActivityIndicator />}
      {treinos.isError && (
        <>
          <Texto suave>{treinos.error.message}</Texto>
          <Botao secundario titulo={tr('Tentar de novo')} onPress={() => treinos.refetch()} />
        </>
      )}
      {treinos.data && agora && <Linha item={agora} treinos={treinos.data} />}
      {treinos.data && porAssunto(meus).map((a) => <Assunto key={a.nome} {...a} treinos={treinos.data} />)}
      {outros.length > 0 && (
        <Botao secundario titulo={abertos ? tr('Esconder os outros') : tr('Ver mais {0}, de outros instrumentos', outros.length)} onPress={() => setAbertos(!abertos)} />
      )}
      {treinos.data && abertos && outros.map((i) => <Linha key={i.tipo} item={i} treinos={treinos.data} />)}
    </Cartao>
  );
}

function Assunto({ nome, icone, resumo, itens, treinos }: ReturnType<typeof porAssunto>[number] & { treinos: TreinosRapidos }) {
  const [aberto, setAberto] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" aria-expanded={aberto} accessibilityLabel={`${nome}: ${resumo}`}
        onPress={() => setAberto(!aberto)} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}>
        <Text style={estilos.icone}>{icone}</Text>
        <View style={estilos.meio}>
          <Text style={estilos.nome}>{nome}</Text>
          {!aberto && <Texto suave>{resumo}</Texto>}
        </View>
        <Text style={estilos.seta}>{aberto ? '−' : '+'}</Text>
      </Pressable>
      {aberto && <View style={estilos.dentro}>{itens.map((i) => <Linha key={i.tipo} item={i} treinos={treinos} />)}</View>}
    </View>
  );
}

function Linha({ item, treinos: { hoje, sugestao, motivoDaSugestao } }: { item: TreinosRapidos['itens'][number]; treinos: TreinosRapidos }) {
  const router = useRouter();
  const { icone, nome, explica, rota } = RAPIDOS[item.tipo];
  const sugerido = item.tipo === sugestao;
  const motivo = sugerido ? motivoDaSugestao : null;
  const situacao = situacaoDoTreino(item, hoje);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${nome}${sugerido ? tr(', sugestão de agora') : ''}. ${explica} ${motivo ?? ''} ${situacao}`}
      onPress={() => router.push(rota)} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}>
      <Text style={estilos.icone}>{icone}</Text>
      <View style={estilos.meio}>
        <View style={estilos.topo}>
          <Text style={estilos.nome}>{nome}</Text>
          {sugerido && <Etiqueta tom="ambar">{tr('Agora')}</Etiqueta>}
        </View>
        <Texto suave>{explica}</Texto>
        {motivo && <Texto>{motivo}</Texto>}
        <Text style={estilos.situacao}>{situacao}</Text>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 64, paddingVertical: espaco.p, borderTopWidth: 1, borderTopColor: cores.campoBorda },
  dentro: { paddingLeft: espaco.m },
  icone: { fontSize: 24, width: 32, textAlign: 'center' },
  meio: { flex: 1, gap: 2 },
  topo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espaco.p },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  situacao: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
});
