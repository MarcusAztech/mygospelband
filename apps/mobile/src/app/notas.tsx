import { tr } from '@/lib/idioma';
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
      <Stack.Screen options={{ headerShown: true, title: tr('Ler notas'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Ler notas')}>
          <Texto>{tr('Entre com seu e-mail para guardar as notas e subir de nível.')}</Texto>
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
      titulo: tr('Exercício {0} de {1}', etapa + 1, exercicios.length), ultimo,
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
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_LEITURA[nivel].explica)}</Texto>
          </View>
        )}
        {ex.tipo === 'nomear' ? <DarONome key={ex.id} ex={ex} {...comum} /> : <LerETocarNotas key={ex.id} ex={ex} {...comum} />}
      </>
    );
  }
  const nota = media(notas) ?? 0;
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_LEITURA[nivel].nome.toLowerCase())}>
        {(['tocar', 'nomear'] as const).map((tipo) => {
          const dele = media(notas.filter((_, i) => exercicios[i]!.tipo === tipo));
          return <Texto claro key={tipo}>{`${tipo === 'tocar' ? tr('Ler e tocar') : tr('Dar o nome')}: ${dele}`}</Texto>;
        })}
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? tr('Leu de primeira. A pauta já é sua amiga.') : nota >= 70 ? tr('Boa leitura. Repita outro dia para firmar.') : tr('Ache primeiro a linha da clave e conte a partir dela. Fica rápido com o tempo.')}
      </TicoDiz>
      <DepoisDaPratica tipo="leitura" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
