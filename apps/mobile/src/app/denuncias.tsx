import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { quandoFoi } from '@/lib/recados';
import { cores, espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Mensagens denunciadas na conversa dos ministérios: a liderança apaga ou mantém. */
export default function TelaDenuncias() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const q = useQuery({ queryKey: ['denuncias', igrejaId], queryFn: () => api.denuncias(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const resolver = useMutation({
    mutationFn: (v: { id: string; apagar: boolean }) => api.resolverDenuncia(token!, igrejaId!, v.id, v.apagar),
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: ['denuncias', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['conversa'] });
    },
  });
  const agora = new Date();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Mensagens denunciadas'), headerLeft: () => <BotaoVoltar para="/conversas" /> }} />
      {q.isPending && <ActivityIndicator color={cores.primaria} />}
      {q.isError && <TicoDiz humor="desconfiado">{q.error.message}</TicoDiz>}
      {q.isSuccess && q.data.itens.length === 0 && <TicoDiz>{tr('Nenhuma mensagem denunciada. Tudo em paz na conversa.')}</TicoDiz>}
      {resolver.isError && <Texto>{resolver.error.message}</Texto>}
      {q.data?.itens.map((d) => (
        <Cartao key={d.mensagemId} titulo={d.autor ?? tr('Conta removida')}>
          <Texto suave>{tr('{0} · denunciada {1}{2}', d.ministerio, quandoFoi(d.criadoEm, agora), d.quantas > 1 ? tr(' por {0} pessoas', d.quantas) : '')}</Texto>
          <Texto forte>{`“${d.texto}”`}</Texto>
          {d.motivos.map((m, i) => <Texto key={i}>{tr('Motivo: {0}', m)}</Texto>)}
          {d.apagada && <Texto suave>{tr('A mensagem já foi apagada da conversa.')}</Texto>}
          <View style={estilos.fila}>
            {!d.apagada && <Botao variante="ambar" titulo={tr('Apagar a mensagem')} onPress={() => resolver.mutate({ id: d.mensagemId, apagar: true })}
              carregando={resolver.isPending && resolver.variables.id === d.mensagemId && resolver.variables.apagar} />}
            <Botao secundario titulo={d.apagada ? tr('Já resolvi') : tr('Manter a mensagem')} onPress={() => resolver.mutate({ id: d.mensagemId, apagar: false })}
              carregando={resolver.isPending && resolver.variables.id === d.mensagemId && !resolver.variables.apagar} />
          </View>
        </Cartao>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({ fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p } });
