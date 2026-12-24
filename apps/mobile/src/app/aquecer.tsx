import { tr } from '@/lib/idioma';
import type { Aquecimento, PassoDoAquecimento, VozDoAquecimento } from '@mgb/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { comentarPasso, nomesDaVolta, notaDoAquecimento, notasCertas, type PassoFeito, PERTO_CENTS, roteiroDoPasso, type VoltaCantada, voltaParaMostrar } from '@/lib/ensino/aquecer';
import { nomeComOitava } from '@/lib/ensino/extensao';
import { useMicrofone } from '@/lib/ensino/microfone';
import { BarraProgresso } from '@/lib/ensino/passo';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarSons } from '@/lib/ensino/som';
import { escolherVozAguda, vozAguda } from '@/lib/ensino/voz';
import { VozNaAula } from '@/lib/ensino/voz-na-aula';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Aquecer a voz: o app toca um desenho curto, a pessoa repete, e ele sobe aos poucos. */
export default function TelaAquecer() {
  const router = useRouter();
  const { token } = useSessao();
  const [voz, setVoz] = useState<VozDoAquecimento>(() => (vozAguda() ? 'aguda' : 'grave'));
  const [vez, setVez] = useState(0);
  const dados = useQuery({ queryKey: ['aquecimento', token, voz], queryFn: () => api.aquecimento(token!, voz), enabled: !!token, placeholderData: keepPreviousData });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Aquecer a voz'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Aquecer a voz')}>
          <Texto>{tr('Entre com seu e-mail para aquecer dentro da sua extensão.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && dados.isPending && <ActivityIndicator />}
      {dados.isError && (
        <>
          <Aviso>{tr('Não consegui montar o aquecimento. {0}', dados.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => dados.refetch()} />
        </>
      )}
      {dados.data && (
        <Sequencia key={vez} dados={dados.data} voz={voz} aoRepetir={() => setVez(vez + 1)}
          aoMudarVoz={(v) => { escolherVozAguda(v === 'aguda'); setVoz(v); }} />
      )}
    </Tela>
  );
}

function Sequencia({ dados: { medida, faixa, passos }, voz, aoMudarVoz, aoRepetir }: {
  dados: Aquecimento; voz: VozDoAquecimento; aoMudarVoz: (v: VozDoAquecimento) => void; aoRepetir: () => void;
}) {
  const router = useRouter();
  const mic = useMicrofone();
  const guardar = useGuardarPratica('aquecer');
  const [feitos, setFeitos] = useState<(PassoFeito | null)[]>([]);
  const passo = passos[feitos.length];

  const seguir = (feito: PassoFeito | null) => {
    const todos = [...feitos, feito];
    const nota = notaDoAquecimento(todos);
    if (todos.length === passos.length && nota !== null) guardar.mutate(nota);
    setFeitos(todos);
  };

  if (passo) {
    return (
      <>
        <BarraProgresso etapa={feitos.length} total={passos.length} />
        {feitos.length === 0 && (
          <Cartao titulo={tr('Na sua medida')}>
            <Texto>{tr('Do {0} ao {1}{2}', nomeComOitava(faixa.grave), nomeComOitava(faixa.aguda), medida ? tr(', a extensão que você mediu.') : tr('. É uma faixa comum: meça a sua voz para aquecer na medida certa.'))}</Texto>
            {!medida && (
              <>
                <Pilulas opcoes={[{ valor: 'grave', rotulo: tr('Voz grave') }, { valor: 'aguda', rotulo: tr('Voz aguda') }]} valor={voz} aoEscolher={aoMudarVoz} />
                <Botao secundario titulo={tr('Medir a minha voz')} onPress={() => router.push('/minha-voz')} />
              </>
            )}
            <Texto suave>{tr('Se doer ou arranhar, pare. Aquecimento bom não machuca.')}</Texto>
            <Botao secundario titulo={tr('Respirar primeiro')} onPress={() => router.push('/respirar')} />
          </Cartao>
        )}
        <Passo key={`${passo.id}-${passo.bases[0]}`} passo={passo} mic={mic} titulo={`${feitos.length + 1}. ${passo.nome}`}
          ultimo={feitos.length + 1 === passos.length} aoSeguir={seguir} />
      </>
    );
  }
  const nota = notaDoAquecimento(feitos);
  return (
    <>
      <Cartao destaque titulo={feitos.some(Boolean) ? tr('Voz aquecida') : tr('Fica para a próxima')}>
        {passos.map((p, i) => {
          const f = feitos[i];
          return <Texto claro key={p.id}>{`${p.nome}: ${!f ? tr('pulado') : f.ouviu ? tr('{0} de {1} notas', f.certas, f.total) : tr('feito, sem nota')}`}</Texto>;
        })}
      </Cartao>
      <TicoDiz humor="animado">{tr('Beba água e fale normalmente até a hora de cantar. Sussurrar cansa mais do que falar.')}</TicoDiz>
      {nota === null && <Texto suave>{tr('Sem ouvir a sua voz, eu não guardo nota nem conto no treino de hoje.')}</Texto>}
      <DepoisDaPratica tipo="aquecer" guardar={guardar} />
      <Botao secundario titulo={tr('Aquecer de novo')} onPress={aoRepetir} desabilitado={guardar.isPending} />
    </>
  );
}

/** `nota` é nula enquanto o app toca. */
interface Agora { volta: number; nota: number | null }

function Passo({ passo, mic, titulo, ultimo, aoSeguir }: {
  passo: PassoDoAquecimento; mic: ReturnType<typeof useMicrofone>; titulo: string; ultimo: boolean; aoSeguir: (f: PassoFeito | null) => void;
}) {
  const [agora, setAgora] = useState<Agora | null>(null);
  const [feito, setFeito] = useState<PassoFeito | null>(null);
  const [volta, setVolta] = useState<VoltaCantada | null>(null);
  const [comMic, setComMic] = useState(true);
  const [semSom, setSemSom] = useState(false);
  const cancelar = useRef<(() => void)[]>([]);
  const parar = useCallback(() => { cancelar.current.forEach((f) => f()); cancelar.current = []; mic.ouvir(null); setAgora(null); }, [mic.ouvir]);
  useEffect(() => () => { cancelar.current.forEach((f) => f()); mic.ouvir(null); }, [mic.ouvir]);

  const comecar = async (comMicrofone: boolean) => {
    if (comMicrofone && !mic.ligado && !(await mic.ligar())) return;
    parar();
    const roteiro = roteiroDoPasso(passo);
    const calar = tocarSons(roteiro.sons);
    if (!calar) return setSemSom(true);
    const inicio = performance.now() + 50;
    const leituras: { t: number; hz: number }[] = [];
    if (comMicrofone) mic.ouvir((hz) => { if (hz !== null) leituras.push({ t: (performance.now() - inicio) / 1000, hz }); });
    setFeito(null);
    setComMic(comMicrofone);
    setAgora({ volta: 0, nota: null });
    const em = (s: number, f: () => void) => { const id = setTimeout(f, s * 1000 + 50); return () => clearTimeout(id); };
    cancelar.current = [
      calar,
      ...roteiro.vezes.flatMap((v, volta) => [
        ...v.notas.map((_, i) => em(v.de + i * v.dura, () => setAgora({ volta, nota: i }))),
        em(v.de + v.notas.length * v.dura, () => setAgora({ volta: Math.min(volta + 1, roteiro.vezes.length - 1), nota: null })),
      ]),
      em(roteiro.fim, () => {
        parar();
        // Só vale o que soou na vez da pessoa: antes disso, o microfone ouve o próprio app.
        const dela = leituras.filter((l) => roteiro.vezes.some((v) => l.t >= v.de && l.t < v.de + v.notas.length * v.dura));
        const total = roteiro.vezes.reduce((s, v) => s + v.notas.length, 0);
        const ouviu = comMicrofone && dela.length >= total;
        setFeito({ certas: notasCertas(roteiro.vezes, leituras), total, ouviu });
        setVolta(ouviu ? voltaParaMostrar(roteiro.vezes, leituras) : null);
      }),
    ];
  };

  if (agora) {
    const cantando = agora.nota !== null;
    return (
      <Cartao titulo={titulo}>
        <View style={[estilos.palco, cantando && estilos.suaVez]}>
          <Text style={estilos.dica} accessibilityLiveRegion="polite">{cantando ? tr('Sua vez') : tr('Escute e respire')}</Text>
          <View style={estilos.linha}>
            {passo.silabas.map((s, i) => <Text key={i} style={[estilos.silaba, i === agora.nota && estilos.atual]}>{s}</Text>)}
          </View>
          <Text style={estilos.dica}>{tr('{0} de {1}, a partir do {2}', agora.volta + 1, passo.bases.length, nomeComOitava(passo.bases[agora.volta]!))}</Text>
        </View>
        <Botao secundario titulo={tr('Parar')} onPress={parar} />
      </Cartao>
    );
  }
  const seguinte = ultimo ? tr('Terminar') : tr('Próximo');
  return (
    <Cartao titulo={titulo}>
      <Texto>{passo.como}</Texto>
      {!feito && <Texto suave>{tr('Eu toco, você repete. A cada vez começa um pouco mais alto, e no fim volta.')}</Texto>}
      {!!mic.erro && <Aviso>{mic.erro}</Aviso>}
      {semSom && <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para aquecer.')}</Aviso>}
      {feito && <View accessibilityLiveRegion="polite"><TicoDiz humor="sorrindo">{comMic ? comentarPasso(feito) : tr('Feito. Se a voz ainda estiver pesada, repita.')}</TicoDiz></View>}
      {feito && volta && (
        <>
          <Texto forte>{volta.escapou ? tr('Onde mais escapou, a partir do {0}', nomeComOitava(volta.notas[0]!)) : tr('A mais aguda, a partir do {0}', nomeComOitava(volta.notas[0]!))}</Texto>
          <VozNaAula notas={volta.notas} nomes={nomesDaVolta(volta.notas)} voz={volta.voz} tolerancia={PERTO_CENTS} />
        </>
      )}
      {feito && <Botao titulo={seguinte} onPress={() => aoSeguir(feito)} />}
      <Botao variante={feito ? 'secundario' : 'primario'} titulo={feito ? tr('Repetir este') : tr('Começar')} onPress={() => comecar(feito ? comMic : true)} />
      {!feito && <Botao secundario titulo={tr('Fazer sem o microfone')} onPress={() => comecar(false)} />}
      {!feito && <Botao secundario titulo={tr('Pular este')} onPress={() => aoSeguir(null)} />}
      <Texto suave>{tr('O som do microfone é analisado no aparelho e não é gravado nem enviado.')}</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  palco: { minHeight: 180, borderRadius: 24, borderWidth: 3, borderColor: cores.primariaClara, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', gap: espaco.m, padding: 12 },
  suaVez: { borderColor: cores.primaria },
  linha: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: espaco.p },
  silaba: { fontFamily: fontes.textoForte, fontSize: 20, color: cores.primariaTexto, paddingHorizontal: 4, borderRadius: 8 },
  atual: { backgroundColor: cores.primaria, color: cores.sobrePrimaria },
  dica: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto, textAlign: 'center' },
});
