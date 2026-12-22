import type { NivelOuvido, PerguntaOuvido, RodadaOuvido } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarAcordes } from '@/lib/ensino/som';
import { NIVEIS_OUVIDO, notaDaRodada, paraRevisar, partitura, sinalDaOpcao } from '@/lib/ensino/treino-ouvido';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Treino de ouvido: oito perguntas com os acordes das músicas dos cultos. */
export default function TelaOuvido() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['ouvido', token, vez, nivel], queryFn: () => api.rodadaOuvido(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Treino de ouvido', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Treino de ouvido">
          <Texto>Entre com seu e-mail para treinar com as músicas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && rodada.isPending && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{`Não consegui montar a rodada. ${rodada.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, perguntas, musicas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaOuvido; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [respostas, setRespostas] = useState<number[]>([]);
  const guardar = useGuardarPratica('ouvido', nivel);
  const nota = notaDaRodada(perguntas, respostas);
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  if (etapa < perguntas.length) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={perguntas.length} />
        {etapa === 0 && respostas.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_OUVIDO[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{`${NIVEIS_OUVIDO[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
          </View>
        )}
        {etapa === 0 && (
          <TicoDiz humor="sorrindo">
            {musicas.length ? 'Separei acordes das músicas dos seus cultos. Use fone, se tiver.' : 'Quando a sua igreja montar o repertório de um culto, eu uso as músicas dela. Use fone, se tiver.'}
          </TicoDiz>
        )}
        <CartaoPergunta key={etapa} p={perguntas[etapa]!} etapa={etapa} total={perguntas.length} resposta={respostas[etapa] ?? null}
          aoResponder={(r) => setRespostas([...respostas, r])} aoAvancar={avancar} />
      </>
    );
  }
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}, nível ${NIVEIS_OUVIDO[nivel].nome.toLowerCase()}`}>
        {paraRevisar(perguntas, respostas).map((r) => <Texto claro key={r.rotulo}>{`${r.rotulo}: ${r.certas} de ${r.total}`}</Texto>)}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota === 100 ? 'Ouvido afinado. Na próxima, feche os olhos.' : nota >= 70 ? 'Bom ouvido. Repita outro dia para firmar.' : 'Ouvido se treina igual a dedo: um pouco por dia. Eu também comecei só fazendo tique.'}
      </TicoDiz>
      <DepoisDaPratica tipo="ouvido" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}

const MARCA = { certa: '✓', errada: '✕' };

function CartaoPergunta({ p, etapa, total, resposta, aoResponder, aoAvancar }: {
  p: PerguntaOuvido; etapa: number; total: number; resposta: number | null; aoResponder: (opcao: number) => void; aoAvancar: () => void;
}) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const tocar = useCallback((opcao: number) => {
    parar.current?.();
    parar.current = tocarAcordes(partitura(p, opcao));
    if (parar.current) setOuviu(true);
    else setSemSom(true);
  }, [p]);

  return (
    <Cartao titulo={`Pergunta ${etapa + 1} de ${total}`}>
      <Texto forte>{p.pergunta}</Texto>
      <Texto suave>{p.contexto}</Texto>
      <Botao variante="ambar" titulo={ouviu ? 'Ouvir de novo' : 'Ouvir'} onPress={() => tocar(p.certa)} />
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.</Aviso>}
      <View style={estilos.opcoes}>
        {p.opcoes.map((o, i) => {
          const sinal = sinalDaOpcao(p, resposta, i);
          const estado = sinal === 'certa' ? ', a certa' : sinal === 'errada' ? ', a sua resposta, errada' : '';
          return (
            <Pressable key={o.rotulo} accessibilityRole="button" disabled={!ouviu} accessibilityState={{ disabled: !ouviu }}
              accessibilityLabel={resposta === null ? o.rotulo : `Ouvir ${o.rotulo}${estado}`}
              onPress={() => (resposta === null ? aoResponder(i) : tocar(i))}
              style={({ pressed }) => [estilos.opcao, !ouviu && { opacity: 0.5 }, sinal && estilos[sinal], pressed && { backgroundColor: cores.primariaClara }]}>
              <Text style={estilos.rotulo}>{o.rotulo}</Text>
              {sinal && <Text style={[estilos.marca, { color: sinal === 'certa' ? cores.certo : cores.alerta }]}>{MARCA[sinal]}</Text>}
            </Pressable>
          );
        })}
      </View>
      {!ouviu && !semSom && <Texto suave>Ouça antes de responder. Pode repetir quantas vezes quiser.</Texto>}
      {resposta !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{`${resposta === p.certa ? 'Isso!' : 'Quase.'} ${p.explicacao}`}</Texto>
          <Texto suave>Toque nas opções para comparar o som de cada uma.</Texto>
          <Botao titulo={etapa + 1 < total ? 'Próxima pergunta' : 'Ver resultado'} onPress={aoAvancar} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  opcoes: { gap: espaco.p },
  opcao: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
  rotulo: { flexShrink: 1, fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  marca: { fontFamily: fontes.textoForte, fontSize: 18 },
});
