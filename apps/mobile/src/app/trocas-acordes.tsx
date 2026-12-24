import { tr } from '@/lib/idioma';
import { META_DE_TROCAS, type ParDeAcordes, SEGUNDOS_DA_TROCA, type TrocasFeitas } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import { dedosNaTroca, trocaParaOuvir } from '@/lib/ensino/dedos-na-troca';
import { Instrumento3D } from '@/lib/ensino/em-3d/instrumento-3d';
import { useEm3D } from '@/lib/ensino/em-3d/escolha';
import { poseDoAcorde } from '@/lib/ensino/em-3d/pose';
import { FormaDoAcorde } from '@/lib/ensino/forma-do-acorde';
import { BotoesDeOuvir, useOuvirQuadro } from '@/lib/ensino/ouvir-quadro';
import { useEscuta } from '@/lib/ensino/microfone';
import { brilho, cromaDe, OuvinteAtaques, reconhecerAcorde, volume } from '@/lib/ensino/ouvido';
import { audio, clique, tocarNota } from '@/lib/ensino/som';
import { SeguirDepoisDaPratica } from '@/lib/ensino/pratica-livre';
import { criarContador, fraseDoPar, fraseDoResultado } from '@/lib/ensino/trocas';
import { lerPares } from '@/lib/ensino/trocas-ouvidas';
import { AFINACAO_VIOLAO } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { O_QUE_E_O_NUMERO } from '@/lib/musicas/desenho-acorde';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { filaDeNotas } from '@/lib/ensino/fila-de-notas';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Um minuto trocando entre dois acordes: o app ouve e conta, ou a própria pessoa conta. */
export default function TelaTrocas() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId, pares: escritos } = useLocalSearchParams<{ musicaId?: string; cultoId?: string; /** Os da gravação que a pessoa pôs para ouvir. */ pares?: string }>();
  const [par, setPar] = useState<ParDeAcordes | null>(null);
  const daGravacao = useMemo(() => lerPares(escritos), [escritos]);
  const pares = useQuery({ queryKey: ['trocas', token, musicaId, cultoId], queryFn: () => api.trocasDeAcordes(token!, { musicaId, cultoId }), enabled: !!token && !daGravacao.length });
  const itens = daGravacao.length ? daGravacao : pares.data?.itens;
  const doPar = (q: ParDeAcordes) => (daGravacao.length ? tr('Da gravação que você ouviu') : fraseDoPar(q));
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Troca de acordes'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Troca de acordes')}>
          <Texto>{tr('Entre com seu e-mail para treinar os acordes da sua igreja e guardar seus recordes.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && !itens && pares.isPending && <ActivityIndicator />}
      {pares.isError && !pares.data && (
        <>
          <Aviso>{tr('Não consegui carregar os acordes. {0}', pares.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => pares.refetch()} />
        </>
      )}
      {!!token && itens && !par && (
        <>
          <TicoDiz humor="sorrindo">{tr('Um minuto, dois acordes. Conte as trocas limpas. A meta é {0}.', META_DE_TROCAS)}</TicoDiz>
          <Cartao titulo={tr('Escolha o par')}>
            {itens.map((p) => (
              <Pressable key={`${p.de.nome}-${p.para.nome}`} accessibilityRole="button" accessibilityLabel={tr('{0} e {1}. {2}', p.de.nome, p.para.nome, doPar(p))}
                onPress={() => setPar(p)} style={({ pressed }) => [estilos.par, pressed && { opacity: 0.7 }]}>
                <Text style={estilos.nomes}>{`${p.de.nome} ⇄ ${p.para.nome}`}</Text>
                <View style={{ flex: 1 }}><Texto suave>{doPar(p)}</Texto></View>
                <Text style={estilos.seta}>›</Text>
              </Pressable>
            ))}
          </Cartao>
        </>
      )}
      {par && <Minuto key={`${par.de.nome}-${par.para.nome}`} par={par} aoVoltar={() => setPar(null)} />}
    </Tela>
  );
}

/** Trecho e espera iguais aos dos acordes das aulas: o som novo precisa encher o trecho ouvido. */
const TRECHO = 16_384;
const ESPERA_MS = 380;
const CLAREZA_MINIMA = 0.05;
const CONTAGEM = 3;

function Minuto({ par, aoVoltar }: { par: ParDeAcordes; aoVoltar: () => void }) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const [fase, setFase] = useState<'pronto' | 'contando' | 'valendo' | 'fim'>('pronto');
  const [resta, setResta] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [vezesAntes, setVezesAntes] = useState(par.vezes);
  const [comMicrofone, setComMicrofone] = useState(false);
  const contador = useRef(criarContador(par));
  // O contador vive fora do React: isto só pede para desenhar de novo.
  const [, desenhar] = useState(0);
  const comeca = useRef(0);
  const ataques = useRef(new OuvinteAtaques());
  const analisarEm = useRef<number | null>(null);

  const guardar = useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: async (trocas: number) => (await filaDeNotas.enviarOuGuardar(token!, 'trocas', [], { de: par.de.nome, para: par.para.nome, trocas })) as TrocasFeitas | null,
    onSuccess: (chegou) => chegou && Promise.all([...CHAVES_DA_PRATICA, ['trocas']].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });
  const { mutate } = guardar;

  const acertou = () => { contador.current.acertou(); setAviso(null); desenhar((n) => n + 1); };
  const escuta = useEscuta(TRECHO, (buf, taxa, t) => {
    if (fase !== 'valendo') return;
    const fim = buf.subarray(buf.length - 1024);
    if (ataques.current.quadro(t, volume(fim), brilho(fim))) analisarEm.current = t + ESPERA_MS;
    if (analisarEm.current === null || t < analisarEm.current) return;
    analisarEm.current = null;
    const pedido = contador.current.agora().nome;
    const r = reconhecerAcorde(cromaDe(buf, taxa), contador.current.notas(), pedido);
    if (r.certo) acertou();
    else if (r.clareza >= CLAREZA_MINIMA && contador.current.estranho(r.nome)) setAviso(tr('Soou {0}. Agora é {1}.', r.nome, pedido));
  });

  useEffect(() => {
    if (fase !== 'contando' && fase !== 'valendo') return;
    const relogio = setInterval(() => {
      const passou = (performance.now() - comeca.current) / 1000;
      if (passou < 0) { setResta(Math.ceil(-passou)); return; }
      if (passou >= SEGUNDOS_DA_TROCA) {
        setFase('fim');
        tocarNota(76, 0.5);
        mutate(contador.current.trocas());
        return;
      }
      setFase('valendo');
      setResta(Math.ceil(SEGUNDOS_DA_TROCA - passou));
    }, 100);
    return () => clearInterval(relogio);
  }, [fase, mutate]);

  const comecar = async (ouvir: boolean) => {
    if (ouvir && !(await escuta.ligar())) return;
    if (guardar.isSuccess) setVezesAntes((n) => n + 1);
    guardar.reset();
    setComMicrofone(ouvir);
    contador.current = criarContador(par);
    ataques.current = new OuvinteAtaques();
    analisarEm.current = null;
    setAviso(null);
    const agora = audio()?.currentTime ?? 0;
    for (let i = 0; i < CONTAGEM; i++) clique(agora + i, i === 0);
    comeca.current = performance.now() + CONTAGEM * 1000;
    setResta(CONTAGEM);
    setFase('contando');
  };

  const { agora, depois, trocas } = contador.current;
  const titulo = `${par.de.nome} ⇄ ${par.para.nome}`;
  if (fase === 'contando' || fase === 'valendo') {
    return (
      <Cartao titulo={titulo}>
        <View style={estilos.linha}>
          <Text style={estilos.medida} accessibilityLabel={fase === 'contando' ? tr('Começa em {0}', resta) : tr('Faltam {0} segundos', resta)}>{fase === 'contando' ? tr('Começa em {0}', resta) : `${resta} s`}</Text>
          <Text style={estilos.medida}>{`${trocas()} ${trocas() === 1 ? tr('troca') : tr('trocas')}`}</Text>
        </View>
        <View style={estilos.centro}>
          <Text style={estilos.agora}>{agora().nome}</Text>
          <Texto suave>{tr('Depois: {0}', depois().nome)}</Texto>
        </View>
        {comMicrofone
          ? <View accessibilityLiveRegion="polite"><Texto suave>{aviso ?? tr('Estou ouvindo. Uma batida em cada acorde e deixe soar.')}</Texto></View>
          : <Botao titulo={tr('Toquei limpo')} desabilitado={fase !== 'valendo'} onPress={acertou} />}
        <Botao secundario titulo={tr('Parar')} onPress={() => setFase('pronto')} />
      </Cartao>
    );
  }
  return (
    <>
      {fase === 'fim' && (
        <Cartao destaque titulo={tr('{0} {1} em um minuto', trocas(), trocas() === 1 ? tr('troca') : tr('trocas'))}>
          {guardar.isPending && <ActivityIndicator />}
          {guardar.data && <Texto claro>{fraseDoResultado(trocas(), guardar.data, vezesAntes)}</Texto>}
          {guardar.isError && <Texto claro>{tr('Não consegui guardar. {0}', guardar.error.message)}</Texto>}
        </Cartao>
      )}
      {fase === 'fim' && guardar.isSuccess && <NotasEsperando />}
      {fase === 'fim' && guardar.isError && <Botao titulo={tr('Guardar de novo')} onPress={() => mutate(trocas())} />}
      <Cartao titulo={titulo}>
        <MaoNaTroca par={par} />
        <Texto suave>{tr('A corda mais fina fica em cima. O ✕ marca a corda que não se toca.')}</Texto>
        <VirarBraco />
        {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
        <Botao titulo={fase === 'fim' ? tr('Mais um minuto, com o microfone') : tr('Começar com o microfone')} desabilitado={guardar.isPending} onPress={() => void comecar(true)} />
        <Botao secundario titulo={tr('Eu mesmo conto')} desabilitado={guardar.isPending} onPress={() => void comecar(false)} />
        <Texto suave>{tr('O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Texto>
      </Cartao>
      {fase === 'fim' && guardar.isSuccess && <SeguirDepoisDaPratica tipo="trocas" />}
      <Botao secundario titulo={tr('Escolher outro par')} onPress={aoVoltar} />
    </>
  );
}

const tocar = (nota: number) => { tocarNota(nota, 1); };

/** Os dois acordes, com o dedo que fica parado em outra cor; em 3D, a mão indo de um para o outro. */
function MaoNaTroca({ par: { de, para } }: { par: ParDeAcordes }) {
  const { quadro, qualSoa } = useMemo(() => trocaParaOuvir(de.casas, para.casas), [de, para]);
  const dedos = useMemo(() => dedosNaTroca(de.casas, para.casas), [de, para]);
  const som = useOuvirQuadro(quadro);
  const [escolhido, setEscolhido] = useState(0);
  const vez = som.agora?.vez;
  const soa = vez === undefined ? null : qualSoa(vez);
  const mostrado = [de, para][soa ?? escolhido]!;
  const em3D = useEm3D();
  return (
    <>
      {dedos && <Texto>{tr('De {0} para {1}: {2}', de.nome, para.nome, dedos.frase)}</Texto>}
      {em3D && <Pilulas opcoes={[de, para].map((a, i) => ({ valor: String(i), rotulo: a.nome }))} valor={String(soa ?? escolhido)} aoEscolher={(i) => { som.parar(); setEscolhido(Number(i)); }} />}
      <Instrumento3D instrumento="violao" afinacao={AFINACAO_VIOLAO} aoTocar={tocar} pose={poseDoAcorde(mostrado.casas)} soou={soa === null ? null : `${som.soou} ${soa}`}>
        {[de, para].map((a, i) => <FormaDoAcorde key={a.nome} acorde={a} destaque={dedos?.ficam} soando={soa === i} />)}
      </Instrumento3D>
      {!em3D && <Texto suave>{O_QUE_E_O_NUMERO}</Texto>}
      {!em3D && !!dedos?.ficam.length && <Texto suave>{tr('A cor diferente marca o dedo que fica parado.')}</Texto>}
      <BotoesDeOuvir quadro={quadro} titulo={tr('Ouvir a troca')} som={som} />
    </>
  );
}

const estilos = StyleSheet.create({
  par: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56, borderTopWidth: 1, borderTopColor: cores.campoBorda },
  nomes: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.texto, minWidth: 90 },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: espaco.m },
  medida: { fontFamily: fontes.textoForte, fontSize: 20, color: cores.texto },
  centro: { alignItems: 'center', paddingVertical: espaco.m, gap: espaco.p },
  agora: { fontFamily: fontes.tituloForte, fontSize: 88, color: cores.primariaTexto },
});
