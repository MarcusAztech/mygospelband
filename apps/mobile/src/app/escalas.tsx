import { tr } from '@/lib/idioma';
import { type EscalaDoTom, InstrumentoEscala, type LugarDaEscala, type TipoEscala } from '@mgb/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { notaDaCorda } from '@/lib/ensino/avaliacao';
import { poseNoTeclado } from '@/lib/ensino/em-3d/pose-no-teclado';
import { Teclado3D } from '@/lib/ensino/em-3d/teclado-3d';
import { exercicioDaEscala, nomeDoLugar, nomeNaEscala, quadroDaEscala } from '@/lib/ensino/escalas';
import { ExercicioNaTela } from '@/lib/ensino/exercicios';
import { Improvisar } from '@/lib/ensino/improvisar';
import { LugaresNoBraco } from '@/lib/ensino/no-instrumento';
import { BotoesDeOuvir, useOuvirQuadro } from '@/lib/ensino/ouvir-quadro';
import { QuadroDeDedos } from '@/lib/ensino/quadro-de-dedos';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarNota } from '@/lib/ensino/som';
import { Tecladinho } from '@/lib/ensino/tecladinho';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { Aviso } from '@/lib/musicas/campos-musica';
import { O_QUE_E_O_NUMERO } from '@/lib/musicas/desenho-acorde';
import { Pilulas } from '@/lib/pilulas';
import { SeletorTom } from '@/lib/seletor-tom';
import { useSessao } from '@/lib/sessao';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const INSTRUMENTOS: { valor: InstrumentoEscala; rotulo: string }[] = [
  { valor: 'violao', rotulo: tr('Violão') }, { valor: 'guitarra', rotulo: tr('Guitarra') }, { valor: 'baixo', rotulo: tr('Baixo') }, { valor: 'teclado', rotulo: tr('Teclado') },
];
const TIPOS: { valor: TipoEscala; rotulo: string }[] = [{ valor: 'completa', rotulo: tr('Completa, 7 notas') }, { valor: 'pentatonica', rotulo: tr('Pentatônica, 5 notas') }];
const nada = () => undefined;

/** Escalas: ver as notas do tom no instrumento, ouvir e praticar com correção. */
export default function TelaEscalas() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId, instrumento: vindo } = useLocalSearchParams<{ musicaId?: string; cultoId?: string; instrumento?: string }>();
  const [tom, setTom] = useState('');
  const [tipo, setTipo] = useState<TipoEscala>('completa');
  // Sem escolha, o servidor usa o que a pessoa toca.
  const [instrumento, setInstrumento] = useState(InstrumentoEscala.safeParse(vindo).data);
  const escala = useQuery({
    queryKey: ['escala', token, tom, tipo, instrumento, musicaId, cultoId], queryFn: () => api.escala(token!, { tom, tipo, instrumento, musicaId, cultoId }), enabled: !!token, placeholderData: keepPreviousData, staleTime: Infinity,
  });
  const e = escala.data;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Escalas'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Escalas')}>
          <Texto>{tr('Entre com seu e-mail para ver as escalas nos tons das músicas da sua igreja.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && escala.isPending && <ActivityIndicator />}
      {escala.isError && (
        <>
          <Aviso>{tr('Não consegui carregar a escala. {0}', escala.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => escala.refetch()} />
        </>
      )}
      {e && (
        <>
          <TicoDiz humor="sorrindo">{tr('A escala são as notas que combinam com o tom. É dela que saem introduções, passagens e solos.')}</TicoDiz>
          <Cartao titulo={tr('Qual escala?')}>
            <SeletorTom valor={e.tom} aoMudar={setTom} />
            {e.musicas.length > 0 && (
              <>
                <Texto suave>{tr('Ou o tom de uma música dos cultos:')}</Texto>
                <Pilulas opcoes={e.musicas.map((m, i) => ({ valor: String(i), rotulo: `${m.titulo} · ${m.tom}` }))} valor={null} aoEscolher={(i) => setTom(e.musicas[Number(i)]!.tom)} />
              </>
            )}
            <Pilulas opcoes={TIPOS} valor={e.tipo} aoEscolher={setTipo} />
            <Pilulas opcoes={INSTRUMENTOS} valor={e.instrumento} aoEscolher={setInstrumento} />
          </Cartao>
          <Desenho key={`${e.tom}-${e.tipo}-${e.instrumento}`} escala={e} />
        </>
      )}
    </Tela>
  );
}

function Desenho({ escala }: { escala: EscalaDoTom }) {
  const { tom, tipo, relativo, instrumento, afinacao, notas, lugares } = escala;
  const [qual, setQual] = useState(0);
  const [praticando, setPraticando] = useState(false);
  const nome = useMemo(() => nomeNaEscala(escala), [escala]);
  const lugar = lugares[qual]!;
  const tonica = notas[0]!.classe;
  const quadro = useMemo(() => quadroDaEscala(escala, lugar), [escala, lugar]);
  const som = useOuvirQuadro(quadro);

  if (praticando) return <Praticar escala={escala} lugar={lugar} nome={nome} aoVoltar={() => setPraticando(false)} />;
  return (
    <>
      <Cartao titulo={tr('{0} de {1}', tipo === 'completa' ? tr('Escala') : tr('Pentatônica'), tom)}>
        <Texto forte>{notas.map((n) => n.nome).join(' · ')}</Texto>
        <Texto suave>{tr('São as mesmas notas de {0}. Quem sabe uma, sabe as duas.', relativo)}</Texto>
        {lugares.length > 1 && <Pilulas opcoes={lugares.map((l, i) => ({ valor: String(i), rotulo: nomeDoLugar(l) }))} valor={String(qual)} aoEscolher={(v) => { som.recomecar(); setQual(Number(v)); }} />}
        {afinacao && instrumento !== 'teclado'
          ? <LugaresNoBraco instrumento={instrumento} afinacao={afinacao} casas={lugar.casas} posicoes={lugar.posicoes} dedos={quadro.dedosNoBraco} agora={som.agora?.posicoes} caminho={quadro.onde} vez={som.agora?.vez} soou={som.soou} nome={nome} tonica={tonica} />
          : (
            <Teclado3D notas={lugar.notas} pose={poseNoTeclado(lugar.notas, quadro.maos?.dedos, { mao: quadro.maos?.mao, agora: som.agora?.notas })} nome={nome} aoTocar={(nota) => { tocarNota(nota, 0.8); }}>
              <Tecladinho notas={lugar.notas} alvo={som.agora?.notas ?? lugar.notas} acertadas={[]} errada={null} aoTocar={(nota) => { tocarNota(nota, 0.8); }} aoSoltar={nada} nome={nome} tonica={tonica} dedos={quadro.maos?.dedos} />
            </Teclado3D>
          )}
        <Texto suave>{tr('{0}O quadrado é {1}, a nota que dá nome à escala. Toque no desenho para ouvir.', afinacao ? tr('A corda mais fina fica em cima. ') : '', notas[0]!.nome)}</Texto>
        {quadro.dedosNoBraco && <Texto suave>{O_QUE_E_O_NUMERO}</Texto>}
        {quadro.maos && <Texto suave>{quadro.maos.explica}</Texto>}
        {afinacao && <VirarBraco />}
        {!afinacao && tipo === 'completa' && <QuadroDeDedos tom={tom} notas={notas} />}
        <Botao titulo={tr('Praticar')} onPress={() => { som.parar(); setPraticando(true); }} />
        <BotoesDeOuvir quadro={quadro} titulo={tr('Ouvir subindo e descendo')} som={som} />
      </Cartao>
      <Improvisar tom={tom} classes={notas.map((n) => n.classe)} desenho={(descanso) => {
        const acesa = (nota: number) => descanso.includes(nota % 12);
        return afinacao && instrumento !== 'teclado'
          ? <LugaresNoBraco instrumento={instrumento} afinacao={afinacao} casas={lugar.casas} posicoes={lugar.posicoes} dedos={undefined} soou={0} destaque={lugar.posicoes.filter((p) => acesa(notaDaCorda(afinacao, p.corda, p.casa)))} nome={nome} tonica={tonica} />
          : (
            <Teclado3D notas={lugar.notas} pose={poseNoTeclado(lugar.notas, null, { agora: lugar.notas.filter(acesa) })} nome={nome} aoTocar={(nota) => { tocarNota(nota, 0.8); }}>
              <Tecladinho notas={lugar.notas} alvo={lugar.notas.filter(acesa)} acertadas={[]} errada={null} aoTocar={(nota) => { tocarNota(nota, 0.8); }} aoSoltar={nada} nome={nome} tonica={tonica} />
            </Teclado3D>
          );
      }} />
    </>
  );
}

function Praticar({ escala, lugar, nome, aoVoltar }: { escala: EscalaDoTom; lugar: LugarDaEscala; nome: (nota: number) => string; aoVoltar: () => void }) {
  const ex = useMemo(() => exercicioDaEscala(escala, lugar), [escala, lugar]);
  const guardar = useGuardarPratica('escalas');
  const { mutate } = guardar;
  const terminar = useCallback((nota: number) => mutate(nota), [mutate]);
  return (
    <Cartao titulo={tr('{0} de {1}{2}', escala.tipo === 'completa' ? tr('Escala') : tr('Pentatônica'), escala.tom, lugar.casas.length ? `, ${nomeDoLugar(lugar).toLowerCase()}` : '')}>
      <Texto>{ex.instrucao}</Texto>
      <ExercicioNaTela ex={ex} aoTerminar={terminar} aoAparelho={nada} nome={nome} />
      {guardar.variables !== undefined && !guardar.isIdle && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{tr('Nota {0}. {1}', guardar.variables, guardar.variables >= 90 ? tr('Agora tente sem olhar o desenho.') : guardar.variables >= 70 ? tr('Bom caminho. Repita até sair sem pensar.') : tr('Vá devagar: a nota certa vem antes da velocidade.'))}</Texto>
          <DepoisDaPratica tipo="escalas" guardar={guardar} />
        </View>
      )}
      <Botao secundario titulo={tr('Voltar ao desenho')} onPress={aoVoltar} />
    </Cartao>
  );
}
