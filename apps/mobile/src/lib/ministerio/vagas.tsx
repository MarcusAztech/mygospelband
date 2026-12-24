import { tr } from '@/lib/idioma';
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
    <Cartao titulo={tr('Quer tocar?')} acao={<Etiqueta tom="marca">{todos.length === 1 ? tr('1 encontro') : tr('{0} encontros', todos.length)}</Etiqueta>}>
      <Texto suave>{tr('Ainda falta gente nestes encontros. Pegue a vaga e você já entra confirmado.')}</Texto>
      {itens.map((v) => (
        <View key={v.cultoId} style={{ gap: 6 }}>
          <Texto forte>{`${v.tipo !== 'culto' || v.titulo ? `${nomeDoEvento(v as never)} · ` : ''}${v.ministerio} · ${dataBonita(v.data)}`}</Texto>
          {v.faltam.filter((f) => f.possoPegar).map((f) => (
            <Botao key={f.funcao} secundario titulo={tr('Eu toco {0}', tr(f.funcao))}
              carregando={pegar.isPending && pegar.variables?.cultoId === v.cultoId && pegar.variables.funcao === f.funcao}
              onPress={() => pegar.mutate({ cultoId: v.cultoId, funcao: f.funcao })} />
          ))}
        </View>
      ))}
      {todos.length > itens.length && <Texto suave>{tr('Tem mais {0} depois destes.', todos.length - itens.length)}</Texto>}
      {pegar.isError && <Texto suave>{pegar.error.message}</Texto>}
    </Cartao>
  );
}

/** Na escala do encontro (liderança): quem do ministério pode pegar o que falta, e chamar todo mundo num toque. */
export function ChamarParaVagas({ cultoId, igrejaId, token, falta }: { cultoId: string; igrejaId: string; token: string; falta: string }) {
  const q = useQuery({ queryKey: ['quem-pode-pegar', cultoId, falta], queryFn: () => api.quemPodePegar(token, igrejaId, cultoId) });
  const chamar = useMutation({ mutationFn: () => api.chamarVagas(token, igrejaId, cultoId) });
  const pessoas = q.data?.pessoas ?? [];
  if (!q.data) return null;
  if (pessoas.length === 0) return <Texto suave>{tr('Ninguém do ministério está livre para essas vagas. Dá para chamar alguém de fora.')}</Texto>;
  return (
    <View style={{ gap: 6 }}>
      <Texto suave>{tr('Podem pegar: {0}', pessoas.map((p) => `${p.nome} (${p.funcoes.map((x) => tr(x)).join(tr(' ou '))})`).join(', '))}</Texto>
      {chamar.isSuccess
        ? <Texto forte>{tr('Chamei {0} no celular e por e-mail. Quem pegar entra confirmado.', chamar.data.avisados === 1 ? tr('1 pessoa') : tr('{0} pessoas', chamar.data.avisados))}</Texto>
        : <Botao secundario titulo={pessoas.length === 1 ? tr('Chamar {0}', pessoas[0]!.nome.split(' ')[0]) : tr('Chamar essas {0} pessoas', pessoas.length)}
            carregando={chamar.isPending} onPress={() => chamar.mutate()} />}
      {chamar.isError && <Texto suave>{chamar.error.message}</Texto>}
    </View>
  );
}
