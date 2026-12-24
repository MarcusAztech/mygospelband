import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaPalavras } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoPergunta } from '@/lib/ensino/cartao-pergunta';
import { useDicionario } from '@/lib/ensino/explicacao-do-termo';
import { NIVEIS_PALAVRAS, palavrasQueEscaparam } from '@/lib/ensino/palavras';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { notaDaRodada } from '@/lib/ensino/treino-ouvido';
import { VerExemplo } from '@/lib/ensino/ver-exemplo';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Seis explicações do dicionário: a pessoa lê e diz de que palavra se trata. */
export default function TelaPalavras() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['palavras', token, vez, nivel], queryFn: () => api.rodadaPalavras(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Palavras de músico'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Palavras de músico')}>
          <Texto>{tr('Entre com seu e-mail para o treino trazer as palavras das suas aulas.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{tr('Não consegui montar a rodada. {0}', rodada.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, perguntas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaPalavras; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const router = useRouter();
  const [etapa, setEtapa] = useState(0);
  const [respostas, setRespostas] = useState<number[]>([]);
  const guardar = useGuardarPratica('palavras', nivel);
  const nota = notaDaRodada(perguntas, respostas);
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const dicionario = useDicionario();
  const p = perguntas[etapa];
  if (p) {
    const exemplo = dicionario.data?.itens.find((t) => t.id === p.termoId)?.som;
    return (
      <>
        <BarraProgresso etapa={etapa} total={perguntas.length} />
        {etapa === 0 && respostas.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_PALAVRAS[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_PALAVRAS[nivel].explica)}</Texto>
          </View>
        )}
        <CartaoPergunta key={etapa} p={{ ...p, pergunta: p.texto, contexto: tr('Que palavra é esta?') }}
          etapa={etapa} total={perguntas.length} depois={exemplo && <VerExemplo exemplo={exemplo} />} resposta={respostas[etapa] ?? null} aoResponder={(r) => setRespostas([...respostas, r])} aoAvancar={avancar} />
      </>
    );
  }
  const escaparam = palavrasQueEscaparam(perguntas, respostas);
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_PALAVRAS[nivel].nome.toLowerCase())}>
        <Texto claro>{tr('Você acertou {0} de {1}.', perguntas.length - escaparam.length, perguntas.length)}</Texto>
      </Cartao>
      {escaparam.length > 0 && (
        <Cartao titulo={tr('Para ver de novo')}>
          <Texto suave>{tr('Toque na palavra para abrir no dicionário. Algumas têm um exemplo para ver e ouvir.')}</Texto>
          <Fila>{escaparam.map((e) => <Acao key={e.id} titulo={e.nome} aoTocar={() => router.push(`/dicionario?termo=${e.id}`)} />)}</Fila>
        </Cartao>
      )}
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota === 100 ? tr('Todas certas. Agora você entende o que a banda fala no ensaio.') : nota >= 70 ? tr('Boa. Use essas palavras no próximo ensaio, que é onde elas ficam.') : tr('Palavra nova é assim mesmo. Abra as que escaparam e tente explicar cada uma com as suas palavras.')}
      </TicoDiz>
      <DepoisDaPratica tipo="palavras" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
