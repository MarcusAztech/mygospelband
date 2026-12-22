import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { nomeDoEvento } from '../evento';

/** No Hoje: "Quero tocar". Encontros do meu ministério com vaga sem ninguém que eu posso pegar. */
export function VagasNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const q = useQuery({ queryKey: ['vagas-abertas', igrejaId], queryFn: () => api.vagasAbertas(token, igrejaId) });
  const pegar = useMutation({
    mutationFn: (v: { cultoId: string; funcao: string }) => api.pegarVaga(token, igrejaId, v.cultoId, v.funcao),
    onSettled: () => {
      for (const k of ['vagas-abertas', 'cultos', 'minhas-tarefas']) void cliente.invalidateQueries({ queryKey: [k, igrejaId] });
    },
  });
  const todos = q.data?.itens ?? [];
  const itens = todos.slice(0, 2);
  if (itens.length === 0) return null;
  return (
    <Cartao titulo="Quer tocar?" acao={<Etiqueta tom="marca">{todos.length === 1 ? '1 encontro' : `${todos.length} encontros`}</Etiqueta>}>
      <Texto suave>Ainda falta gente nestes encontros. Pegue a vaga e você já entra confirmado.</Texto>
      {itens.map((v) => (
        <View key={v.cultoId} style={{ gap: 6 }}>
          <Texto forte>{`${v.tipo !== 'culto' || v.titulo ? `${nomeDoEvento(v as never)} · ` : ''}${v.ministerio} · ${dataBonita(v.data)}`}</Texto>
          {v.faltam.filter((f) => f.possoPegar).map((f) => (
            <Botao key={f.funcao} secundario titulo={`Eu toco ${f.funcao}`}
              carregando={pegar.isPending && pegar.variables?.cultoId === v.cultoId && pegar.variables.funcao === f.funcao}
              onPress={() => pegar.mutate({ cultoId: v.cultoId, funcao: f.funcao })} />
          ))}
        </View>
      ))}
      {todos.length > itens.length && <Texto suave>{`Tem mais ${todos.length - itens.length} depois destes.`}</Texto>}
      {pegar.isError && <Texto suave>{pegar.error.message}</Texto>}
    </Cartao>
  );
}
