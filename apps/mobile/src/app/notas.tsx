import type { NivelOuvido, RodadaLeitura } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { DarONome, LerETocarNotas } from '@/lib/ensino/exercicio-notas';
import { NIVEIS_LEITURA } from '@/lib/ensino/ler-notas';
import { notaDoRitmo as media } from '@/lib/ensino/ler-ritmo';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Leitura de notas na pauta: seis exercícios, com o tecladinho da tela ou um teclado ligado. */
export default function TelaNotas() {
  const router = useRouter();
  const { token } = useSessao();
  // Voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['leitura', token, vez, nivel], queryFn: () => api.rodadaLeitura(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Ler notas', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Ler notas">
          <Texto>Entre com seu e-mail para guardar as notas e subir de nível.</Texto>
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

function Rodada({ rodada: { nivel, exercicios }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaLeitura; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [notas, setNotas] = useState<number[]>([]);
  const guardar = useGuardarPratica('leitura', nivel);
  const ex = exercicios[notas.length];

  if (ex) {
    const etapa = notas.length;
    const ultimo = etapa + 1 === exercicios.length;
    const comum = {
      titulo: `Exercício ${etapa + 1} de ${exercicios.length}`, ultimo,
      aoTerminar: (nota: number) => {
        const todas = [...notas, nota];
        const final = media(todas);
        if (ultimo && final !== null) guardar.mutate(final);
        setNotas(todas);
      },
    };
    return (
      <>
        <BarraProgresso etapa={etapa} total={exercicios.length} />
        {etapa === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_LEITURA[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{`${NIVEIS_LEITURA[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
          </View>
        )}
        {ex.tipo === 'nomear' ? <DarONome key={ex.id} ex={ex} {...comum} /> : <LerETocarNotas key={ex.id} ex={ex} {...comum} />}
      </>
    );
  }
  const nota = media(notas) ?? 0;
  return (
    <>
      <Cartao destaque titulo={`Nota ${nota}, nível ${NIVEIS_LEITURA[nivel].nome.toLowerCase()}`}>
        {(['tocar', 'nomear'] as const).map((tipo) => {
          const dele = media(notas.filter((_, i) => exercicios[i]!.tipo === tipo));
          return <Texto claro key={tipo}>{`${tipo === 'tocar' ? 'Ler e tocar' : 'Dar o nome'}: ${dele}`}</Texto>;
        })}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? 'Leu de primeira. A pauta já é sua amiga.' : nota >= 70 ? 'Boa leitura. Repita outro dia para firmar.' : 'Ache primeiro a linha da clave e conte a partir dela. Fica rápido com o tempo.'}
      </TicoDiz>
      <DepoisDaPratica tipo="leitura" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
