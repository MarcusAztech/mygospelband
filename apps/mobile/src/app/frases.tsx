import { tr } from '@/lib/idioma';
import type { NivelOuvido, RodadaFrases } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import type { AoQuadro } from '@/lib/ensino/entrada-microfone';
import { RepetirFrase, TRECHO_DA_FRASE } from '@/lib/ensino/exercicio-frase';
import { notaDoRitmo as media } from '@/lib/ensino/ler-ritmo';
import { useEscuta } from '@/lib/ensino/microfone';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { ENTRADAS_DA_FRASE, type EntradaDaFrase, NIVEIS_FRASES } from '@/lib/ensino/repetir';
import { instrumentoDeclarado } from '@/lib/ensino/treino';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Cinco frases curtas: o app toca e a pessoa toca de volta, no teclado ou no instrumento. */
export default function TelaFrases() {
  const router = useRouter();
  const { token } = useSessao();
  // Cada visita e cada "outra rodada" sorteia de novo; voltar para a aba do navegador não pode trocar a rodada no meio.
  const [vez, setVez] = useState(0);
  // Sem escolha, o nível sai das últimas notas.
  const [nivel, setNivel] = useState<NivelOuvido>();
  const rodada = useQuery({
    queryKey: ['frases', token, vez, nivel], queryFn: () => api.rodadaFrases(token!, nivel), enabled: !!token, staleTime: Infinity, gcTime: 0,
  });
  // Quem toca cordas começa no microfone; o resto, no teclado. A escolha vale para as próximas rodadas desta visita.
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [escolhida, setEscolhida] = useState<EntradaDaFrase>();
  const declarado = instrumentoDeclarado(eu.data?.igrejas);
  const entrada = escolhida ?? (declarado === 'baixo' ? 'baixo' : declarado === 'violao' || declarado === 'guitarra' ? 'cordas' : 'teclado');
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Repetir de ouvido'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Repetir de ouvido')}>
          <Texto>{tr('Entre com seu e-mail para o treino seguir o seu nível.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && (rodada.isPending || eu.isPending) && <ActivityIndicator />}
      {rodada.isError && (
        <>
          <Aviso>{tr('Não consegui montar a rodada. {0}', rodada.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => rodada.refetch()} />
        </>
      )}
      {rodada.data && !eu.isPending && <Rodada key={`${vez}-${nivel}`} rodada={rodada.data} entrada={entrada} aoEscolherEntrada={setEscolhida} aoEscolherNivel={setNivel}
        aoRepetir={() => { setNivel(undefined); setVez(vez + 1); }} />}
    </Tela>
  );
}

function Rodada({ rodada: { nivel, frases }, entrada, aoEscolherEntrada, aoEscolherNivel, aoRepetir }: {
  rodada: RodadaFrases; entrada: EntradaDaFrase; aoEscolherEntrada: (e: EntradaDaFrase) => void; aoEscolherNivel: (n: NivelOuvido) => void; aoRepetir: () => void;
}) {
  const [notas, setNotas] = useState<number[]>([]);
  const guardar = useGuardarPratica('frases', nivel);
  const quadro = useRef<AoQuadro | null>(null);
  const escuta = useEscuta(TRECHO_DA_FRASE, (...q) => quadro.current?.(...q));
  const etapa = notas.length;
  const frase = frases[etapa];

  if (frase) {
    const ultima = etapa + 1 === frases.length;
    const comMicrofone = entrada !== 'teclado';
    return (
      <>
        <BarraProgresso etapa={etapa} total={frases.length} />
        {etapa === 0 && (
          <View style={{ gap: espaco.p }}>
            <Pilulas opcoes={([1, 2, 3] as const).map((n) => ({ valor: String(n), rotulo: NIVEIS_FRASES[n].nome }))} valor={String(nivel)}
              aoEscolher={(v) => aoEscolherNivel(Number(v) as NivelOuvido)} />
            <Texto suave>{tr('{0} O nível muda sozinho com as suas notas.', NIVEIS_FRASES[nivel].explica)}</Texto>
          </View>
        )}
        {/* Fica em todas as frases: quem o microfone não ouve bem passa para o teclado sem perder a rodada. */}
        <View style={{ gap: espaco.p }}>
          <Texto forte>{tr('Vou tocar com')}</Texto>
          <Pilulas opcoes={ENTRADAS_DA_FRASE} valor={entrada} aoEscolher={aoEscolherEntrada} />
        </View>
        {comMicrofone && !escuta.ligado && (
          <Cartao titulo={tr('Ligue o microfone')}>
            <Texto>{tr('O app ouve o seu instrumento aqui no aparelho. O som não é gravado nem enviado.')}</Texto>
            {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
            <Botao titulo={tr('Ligar o microfone')} onPress={escuta.ligar} />
          </Cartao>
        )}
        {(!comMicrofone || escuta.ligado) && (
          <RepetirFrase key={`${frase.id}-${entrada}`} frase={frase} entrada={entrada} ouvindo={comMicrofone && escuta.ligado} quadro={quadro}
            titulo={tr('Frase {0} de {1}', etapa + 1, frases.length)} ultima={ultima}
            aoTerminar={(nota) => {
              const todas = [...notas, nota];
              const final = media(todas);
              if (ultima && final !== null) guardar.mutate(final);
              setNotas(todas);
            }} />
        )}
      </>
    );
  }
  const nota = media(notas) ?? 0;
  const inteiras = notas.filter((n) => n === 100).length;
  return (
    <>
      <Cartao destaque titulo={tr('Nota {0}, nível {1}', nota, NIVEIS_FRASES[nivel].nome.toLowerCase())}>
        <Texto claro>{inteiras === 0 ? tr('Nenhuma frase saiu inteira de primeira, ainda.') : tr('{0} de {1} {2} de primeira.', inteiras, notas.length, inteiras === 1 ? tr('frase saiu inteira') : tr('frases saíram inteiras'))}</Texto>
      </Cartao>
      <TicoDiz humor={nota >= 70 ? 'animado' : 'desconfiado'}>
        {nota >= 90 ? tr('É assim que se tira música de ouvido: uma frase por vez.') : nota >= 70 ? tr('Bom ouvido. Repita outro dia para firmar.') : tr('Cante a frase antes de tocar. O que a voz acha, a mão acha depois.')}
      </TicoDiz>
      <DepoisDaPratica tipo="frases" guardar={guardar} />
      <Botao secundario titulo={tr('Fazer outra rodada')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}
