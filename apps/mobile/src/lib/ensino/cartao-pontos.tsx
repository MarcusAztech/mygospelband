import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { cores, espaco, fontes, raio } from '../tema';
import { fraseDaMudanca, NOME_DA_AREA, ondeDoPonto, resumoDosPontos } from './pontos-da-pratica';
import { RAPIDOS } from './treinos-rapidos';

/** Em Minha prática: tempo, notas, acordes e canto nos últimos 30 dias, com o treino que ajuda no mais fraco. */
export function CartaoPontos() {
  const router = useRouter();
  const { token } = useSessao();
  const dados = useQuery({ queryKey: ['pontos-da-pratica', token], queryFn: () => api.pontosDaPratica(token!), enabled: !!token });
  if (dados.isError) {
    return (
      <Cartao titulo="O que mais escapa">
        <Texto suave>{dados.error.message}</Texto>
        <Botao secundario titulo="Tentar de novo" onPress={() => dados.refetch()} />
      </Cartao>
    );
  }
  const itens = dados.data?.itens;
  if (!itens?.length) return null;
  const treino = itens[0]!.treino;
  return (
    <Cartao titulo="O que mais escapa">
      <Texto forte>{resumoDosPontos(itens)}</Texto>
      {itens.map((p) => {
        const nome = [NOME_DA_AREA[p.area], ondeDoPonto(p, itens)].filter(Boolean).join(' ');
        const mudanca = fraseDaMudanca(p);
        return (
          <View key={`${p.instrumento}-${p.area}`} style={estilos.ponto} accessible accessibilityLabel={`${nome}: nota ${p.nota}. ${mudanca ?? ''}`}>
            <View style={estilos.linha}>
              <Text style={estilos.nome}>{nome}</Text>
              <Text style={estilos.nota}>{p.nota}</Text>
            </View>
            <View style={estilos.trilho}><View style={[estilos.cheio, { width: `${p.nota}%` }]} /></View>
            {!!mudanca && <Texto suave>{mudanca}</Texto>}
          </View>
        );
      })}
      {treino && <Botao titulo={`Treinar: ${RAPIDOS[treino].nome}`} onPress={() => router.push(RAPIDOS[treino].rota)} />}
      <Texto suave>Nota média dos exercícios de aulas e músicas nos últimos 30 dias. O que você contestou não conta.</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  ponto: { gap: 4, paddingVertical: 4 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: espaco.p },
  nome: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  nota: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  cheio: { height: 8, backgroundColor: cores.primaria },
});
