import type { NivelOuvido, PerguntaTom, RodadaTom } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcordeAndando } from '@/lib/ensino/acorde-andando';
import { acordesParaVer, enunciado, explicar, NIVEIS_TOM } from '@/lib/ensino/mudar-tom';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Mudar de tom de cabeça: oito perguntas, com os acordes da igreja e o capotraste. */
export default function TelaMudarTom() {
  const router = useRouter();
  const { token } = useSessao();
  // Voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['tom', token, vez, nivel], queryFn: () => api.rodadaTom(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Mudar de tom', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Mudar de tom">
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

function Rodada({ rodada: { nivel, perguntas }, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaTom; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [acertos, setAcertos] = useState<boolean[]>([]);
  const guardar = useGuardarPratica('tom', nivel);
  const etapa = acertos.length;
  const p = perguntas[etapa];
  const total = perguntas.length;
  const nota = (lista: boolean[]) => Math.round((lista.filter(Boolean).length / total) * 100);

  if (p) {
    return (
      <>
        <BarraProgresso etapa={etapa} total={total} />
        {etapa === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_TOM[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{`${NIVEIS_TOM[nivel].explica} O nível muda sozinho com as suas notas.`}</Texto>
          </View>
        )}
        <Pergunta key={p.id} p={p} titulo={`Pergunta ${etapa + 1} de ${total}`} ultima={etapa + 1 === total}
          aoTerminar={(certo) => {
            const todas = [...acertos, certo];
            if (todas.length === total) guardar.mutate(nota(todas));
            setAcertos(todas);
          }} />
      </>
    );
  }
  const final = nota(acertos);
  return (
    <>
      <Cartao destaque titulo={`Nota ${final}, nível ${NIVEIS_TOM[nivel].nome.toLowerCase()}`}>
        <Texto claro>{`Você acertou ${acertos.filter(Boolean).length} de ${total}.`}</Texto>
      </Cartao>
      {final < 100 && (
        <Cartao titulo="Para rever">
          {perguntas.filter((_, i) => !acertos[i]).map((x) => <Texto key={x.id}>{explicar(x)}</Texto>)}
        </Cartao>
      )}
      <TicoDiz humor={final >= 70 ? 'animado' : 'desconfiado'}>
        {final >= 90 ? 'Pode subir o tom na hora do culto que você vai junto.' : final >= 70 ? 'Está pegando. Repita outro dia para firmar.' : 'Conte a distância entre os dois tons primeiro. Depois é só andar igual com cada acorde.'}
      </TicoDiz>
      <DepoisDaPratica tipo="tom" guardar={guardar} />
      <Botao secundario titulo="Fazer outra rodada" onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}

function Pergunta({ p, titulo, ultima, aoTerminar }: { p: PerguntaTom; titulo: string; ultima: boolean; aoTerminar: (certo: boolean) => void }) {
  const [resposta, setResposta] = useState<string | null>(null);
  const { abre, acordes } = acordesParaVer(p);
  const [qual, setQual] = useState<number>(abre);
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{enunciado(p)}</Texto>
      {resposta === null
        ? <Pilulas opcoes={p.opcoes.map((o) => ({ valor: o, rotulo: o }))} valor={null} aoEscolher={setResposta} />
        : (
          <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
            <Texto forte>{resposta === p.certa ? `✓ Isso, ${p.certa}.` : `✕ Você disse ${resposta}. É ${p.certa}.`}</Texto>
            <Texto>{explicar(p)}</Texto>
            <Botao titulo={ultima ? 'Ver resultado' : 'Próxima'} onPress={() => aoTerminar(resposta === p.certa)} />
            <Pilulas valor={String(qual)} aoEscolher={(v) => setQual(Number(v))} opcoes={acordes.map((a, i) => ({ valor: String(i), rotulo: a.rotulo }))} />
            <AcordeAndando acorde={acordes[qual]!.acorde} tocando={false} />
          </View>
        )}
    </Cartao>
  );
}
