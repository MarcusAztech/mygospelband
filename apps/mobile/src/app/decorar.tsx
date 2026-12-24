import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaDecorar } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoDecorar } from '@/lib/ensino/cartao-decorar';
import { type Decorado, fraseDeDecorar, NIVEIS_DECORAR, notaDeDecorar } from '@/lib/ensino/decorar';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Guardar de cabeça os acordes de uma música, parte por parte, para tocar olhando para a igreja. */
export default function TelaDecorar() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const [musica, setMusica] = useState(musicaId);
  const rodada = useQuery({
    queryKey: ['decorar', token, vez, nivel, musica, cultoId], queryFn: () => api.rodadaDecorar(token!, nivel, { musicaId: musica, cultoId }), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Decorar a música'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Decorar a música')}>
          <Texto>{tr('Entre com seu e-mail para o treino seguir o seu nível e usar as músicas dos seus cultos.')}</Texto>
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
      {rodada.data && (
        <Rodada key={`${vez}-${nivel}-${musica}`} rodada={rodada.data} aoEscolherNivel={setNivel} aoEscolherMusica={setMusica}
          // A mesma música de novo: é repetindo que se decora.
          aoRepetir={() => { setNivel(undefined); setMusica(rodada.data.musica?.id); setVez(vez + 1); }} />
      )}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, musica, tom, olharAntes, musicas, trechos }, aoEscolherNivel, aoEscolherMusica, aoRepetir }: {
  rodada: RodadaDecorar; aoEscolherNivel: (n: NivelOuvido) => void; aoEscolherMusica: (id: string) => void; aoRepetir: () => void;
}) {
  const [etapa, setEtapa] = useState(0);
  const [feitos, setFeitos] = useState<Decorado[]>([]);
  const guardar = useGuardarPratica('decorar', nivel);
  const nota = notaDeDecorar(feitos);
  const avancar = () => {
    if (etapa + 1 === trechos.length) guardar.mutate(nota);
    setEtapa(etapa + 1);
  };

  const t = trechos[etapa];
  if (t) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={trechos.length} />
        {etapa === 0 && feitos.length === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_DECORAR[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_DECORAR[nivel].explica)}</Texto>
            {musicas.length > 1 && <Pilulas opcoes={musicas.map((m) => ({ valor: m.id, rotulo: m.titulo }))} valor={musica?.id ?? null} aoEscolher={aoEscolherMusica} />}
          </View>
        )}
        <Texto forte>{musica ? tr('{0}, no tom de {1}', musica.titulo, tom) : tr('Caminhos comuns, no tom de {0}', tom)}</Texto>
        {!musica && etapa === 0 && <Texto suave>{tr('Quando os cultos da sua igreja tiverem música com cifra, o treino usa os acordes dela.')}</Texto>}
        <CartaoDecorar key={etapa} t={t} etapa={etapa} total={trechos.length} olharAntes={olharAntes} aoConferir={(d) => setFeitos([...feitos, d])} aoAvancar={avancar} />
        {etapa === 0 && feitos.length === 0 && <TicoDiz humor="sorrindo">{tr('Não decore acorde por acorde. Junte de dois em dois e fale em voz alta: a cabeça guarda melhor o que a boca disse.')}</TicoDiz>}
      </>
    );
  }
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_DECORAR[nivel].nome.toLowerCase())}>
        {musica && <Texto claro>{musica.titulo}</Texto>}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>{fraseDeDecorar(trechos, feitos)}</TicoDiz>
      <DepoisDaPratica tipo="decorar" guardar={guardar} />
      <Botao secundario titulo={musica ? tr('De novo, a mesma música') : tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
