import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { espaco } from '../tema';
import { BarrasDeNotas } from './barras-de-notas';
import { fraseDaEvolucao, RAPIDOS } from './treinos-rapidos';

/** Em Minha prática: as últimas notas de cada treino rápido que a pessoa já fez. */
export function EvolucaoDosRapidos() {
  const { token } = useSessao();
  const dados = useQuery({ queryKey: ['treinos-rapidos', token, 'evolucao'], queryFn: () => api.evolucaoDosTreinos(token!), enabled: !!token });
  if (!token || dados.data?.itens.length === 0) return null;
  return (
    <Cartao titulo={tr('Evolução nos treinos rápidos')}>
      {dados.isPending && <ActivityIndicator />}
      {dados.isError && (
        <>
          <Texto suave>{dados.error.message}</Texto>
          <Botao secundario titulo={tr('Tentar de novo')} onPress={() => dados.refetch()} />
        </>
      )}
      {dados.data?.itens.map(({ tipo, feitas }) => (
        <View key={tipo} style={{ gap: espaco.p, paddingVertical: espaco.p }}>
          <Texto forte>{`${RAPIDOS[tipo].icone} ${RAPIDOS[tipo].nome}`}</Texto>
          {feitas.length > 1 && <BarrasDeNotas notas={feitas.map((f) => f.nota)} altura={48} />}
          <Texto suave>{fraseDaEvolucao(feitas)}</Texto>
        </View>
      ))}
    </Cartao>
  );
}
