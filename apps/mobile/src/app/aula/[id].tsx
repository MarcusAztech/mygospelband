import { NOTA_PARA_CONCLUIR } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Uma aula: teoria curta, exercícios avaliados na hora e o resultado. */
export default function TelaAula() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const aula = useQuery({ queryKey: ['aula', id], queryFn: () => api.aula(id) });
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const [etapa, setEtapa] = useState(-1); // -1 teoria; 0..n-1 exercício; n resultado
  const [notas, setNotas] = useState<(number | null)[]>([]);
  const aparelho = useRef<string | undefined>(undefined);

  const enviar = useMutation({
    mutationFn: (nota: number) => api.enviarResultado(token!, id, nota, aparelho.current),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['progresso'] }),
  });

  const total = aula.data?.exercicios.length ?? 0;
  const terminouExercicio = useCallback((nota: number) => {
    setNotas((v) => { const c = [...v]; c[etapa] = nota; return c; });
  }, [etapa]);
  const aoAparelho = useCallback((a: string) => { aparelho.current = a; }, []);

  // Próxima aula da mesma trilha, para seguir sem voltar à Escola.
  const ids = trilhas.data?.itens.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => a.id))) ?? [];
  const proxima = ids[ids.indexOf(id) + 1];
  const mesmaTrilha = proxima?.split('-')[0] === id.split('-')[0];

  const avancar = () => {
    if (etapa + 1 < total) { setEtapa(etapa + 1); return; }
    setEtapa(total);
    const media = Math.round(notas.reduce<number>((s, n) => s + (n ?? 0), 0) / Math.max(1, total));
    if (token) enviar.mutate(media);
  };

  const media = Math.round(notas.reduce<number>((s, n) => s + (n ?? 0), 0) / Math.max(1, total));

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: aula.data?.titulo ?? 'Aula', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {aula.isPending && <ActivityIndicator />}
      {aula.isError && <Cartao titulo="Aula"><Texto>Não consegui abrir esta aula. {aula.error.message}</Texto></Cartao>}
      {aula.data && (
        <>
          <Progresso etapa={etapa} total={total} />

          {etapa === -1 && (
            <>
              <Cartao titulo={aula.data.titulo}>
                <Etiqueta tom="marca">{`${aula.data.minutos} min · ${total} exercício${total > 1 ? 's' : ''}`}</Etiqueta>
                {aula.data.teoria.map((p, i) => <Texto key={i}>{p}</Texto>)}
              </Cartao>
              <TicoDiz humor="sorrindo">{aula.data.dica}</TicoDiz>
              <Botao titulo="Bora praticar" onPress={() => setEtapa(0)} />
            </>
          )}

          {etapa >= 0 && etapa < total && (
            <Cartao titulo={`Exercício ${etapa + 1}`}>
              <Texto forte>{aula.data.exercicios[etapa]!.instrucao}</Texto>
              <ExercicioNaTela key={`${id}-${etapa}`} ex={aula.data.exercicios[etapa]!} aoTerminar={terminouExercicio} aoAparelho={aoAparelho} />
              {notas[etapa] != null && (
                <>
                  <Text style={estilos.notaExercicio}>{`Nota: ${notas[etapa]}`}</Text>
                  <Botao titulo={etapa + 1 < total ? 'Próximo exercício' : 'Ver resultado'} onPress={avancar} />
                </>
              )}
            </Cartao>
          )}

          {etapa === total && (
            <>
              <Cartao destaque titulo="Resultado">
                <Text style={estilos.notaFinal}>{media}</Text>
                <Texto claro>{media >= NOTA_PARA_CONCLUIR ? 'Aula concluída.' : `Faltou pouco: com ${NOTA_PARA_CONCLUIR} a aula fica concluída.`}</Texto>
              </Cartao>
              <TicoDiz humor={media >= 90 ? 'animado' : media >= NOTA_PARA_CONCLUIR ? 'sorrindo' : 'desconfiado'}>
                {media >= 90 ? 'Mandou bem. Já pode chamar o líder para ver.'
                  : media >= NOTA_PARA_CONCLUIR ? 'Passou. Não foi perfeito, mas passou. Amanhã a gente lapida.'
                    : 'Não passou ainda. Normal: ninguém aprende na primeira. Repete comigo.'}
              </TicoDiz>
              {!token && <Texto suave>Entre com seu e-mail para guardar a nota e seguir a trilha de onde parou.</Texto>}
              {enviar.isError && <Texto suave>{`Não consegui guardar a nota agora: ${enviar.error.message}`}</Texto>}
              {media >= NOTA_PARA_CONCLUIR && proxima && mesmaTrilha
                ? <Botao titulo="Próxima aula" onPress={() => router.replace(`/aula/${proxima}`)} />
                : <Botao titulo="Fazer a aula de novo" onPress={() => { setNotas([]); setEtapa(0); }} />}
              <Botao secundario titulo="Voltar para a Escola" onPress={() => router.replace('/escola')} />
              {!token && <Botao variante="ambar" titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />}
            </>
          )}
        </>
      )}
    </Tela>
  );
}

function Progresso({ etapa, total }: { etapa: number; total: number }) {
  const feito = Math.max(0, Math.min(etapa + 1, total + 1)) / (total + 1);
  return (
    <View style={estilos.barra} accessibilityLabel={`Progresso da aula: ${Math.round(feito * 100)}%`}>
      <View style={[estilos.cheio, { width: `${feito * 100}%` }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { height: 12, borderRadius: 999, backgroundColor: cores.primariaClara, overflow: 'hidden' },
  cheio: { height: '100%', backgroundColor: cores.primaria, borderRadius: 999 },
  notaExercicio: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto, textAlign: 'center', marginTop: espaco.p },
  notaFinal: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.sobrePrimaria },
});
