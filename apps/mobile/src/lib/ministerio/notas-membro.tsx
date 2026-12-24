import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { quandoFoi } from '../recados';
import { cores, espaco } from '../tema';

/** Na ficha da pessoa, só para a liderança: notas que a pessoa não vê ("prefere domingo à noite"). Some na própria ficha. */
export function NotasDoMembro({ token, igrejaId, membroId, nome }: { token: string; igrejaId: string; membroId: string; nome: string }) {
  const cliente = useQueryClient();
  const chave = ['notas-membro', igrejaId, membroId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.notasDoMembro(token, igrejaId, membroId), retry: false });
  const [texto, setTexto] = useState('');
  const [apagando, setApagando] = useState<string | null>(null);
  const escrever = useMutation({
    mutationFn: () => api.criarNotaMembro(token, igrejaId, membroId, texto.trim()),
    onSuccess: () => { setTexto(''); void cliente.invalidateQueries({ queryKey: chave }); },
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarNotaMembro(token, igrejaId, id),
    onSuccess: () => { setApagando(null); void cliente.invalidateQueries({ queryKey: chave }); },
  });
  if (!q.isSuccess) return null;
  const agora = new Date();
  return (
    <Cartao titulo={tr('Notas da liderança')}>
      <Texto suave>{tr('Só a liderança lê. {0} não vê.', nome.split(' ')[0])}</Texto>
      {q.data.itens.map((n) => (
        <View key={n.id} style={estilos.nota}>
          <Texto>{n.texto}</Texto>
          <Texto suave>{`${n.minha ? tr('Você') : n.autor ?? tr('Conta removida')} · ${quandoFoi(n.criadoEm, agora)}`}</Texto>
          {apagando === n.id ? (
            <View style={estilos.fila}>
              <Botao variante="ambar" titulo={tr('Apagar')} onPress={() => apagar.mutate(n.id)} carregando={apagar.isPending} />
              <Botao secundario titulo={tr('Não')} onPress={() => setApagando(null)} />
            </View>
          ) : <Botao secundario titulo={tr('Apagar nota')} onPress={() => setApagando(n.id)} />}
        </View>
      ))}
      <Campo value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel={tr('Nova nota sobre {0}', nome)}
        placeholder={tr('Ex.: prefere domingo à noite, está aprendendo baixo…')} />
      {escrever.isError && <Texto>{escrever.error.message}</Texto>}
      <Botao titulo={tr('Guardar nota')} onPress={() => escrever.mutate()} carregando={escrever.isPending} desabilitado={!texto.trim()} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  nota: { gap: 4, paddingVertical: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.campoBorda },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
