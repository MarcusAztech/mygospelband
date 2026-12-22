import { META_DE_TROCAS, type ParDeAcordes, SEGUNDOS_DA_TROCA } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { nomeNota } from '@/lib/ensino/avaliacao';
import { Braco, casasPara } from '@/lib/ensino/braco';
import { CHAVES_DA_PRATICA } from '@/lib/ensino/dia';
import { useEscuta } from '@/lib/ensino/microfone';
import { brilho, cromaDe, OuvinteAtaques, reconhecerAcorde, volume } from '@/lib/ensino/ouvido';
import { audio, clique, tocarNota } from '@/lib/ensino/som';
import { SeguirTreino } from '@/lib/ensino/treino-de-hoje';
import { criarContador, fraseDoPar, fraseDoResultado } from '@/lib/ensino/trocas';
import { AFINACAO_VIOLAO, lerAcorde } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Um minuto trocando entre dois acordes: o app ouve e conta, ou a própria pessoa conta. */
export default function TelaTrocas() {
  const router = useRouter();
  const { token } = useSessao();
  const [par, setPar] = useState<ParDeAcordes | null>(null);
  const pares = useQuery({ queryKey: ['trocas', token], queryFn: () => api.trocasDeAcordes(token!), enabled: !!token });
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Troca de acordes', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo="Troca de acordes">
          <Texto>Entre com seu e-mail para treinar os acordes da sua igreja e guardar seus recordes.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && pares.isPending && <ActivityIndicator />}
      {pares.isError && !pares.data && (
        <>
          <Aviso>{`Não consegui carregar os acordes. ${pares.error.message}`}</Aviso>
          <Botao titulo="Tentar de novo" onPress={() => pares.refetch()} />
        </>
      )}
      {pares.data && !par && (
        <>
          <TicoDiz humor="sorrindo">{`Um minuto, dois acordes. Conte as trocas limpas. A meta é ${META_DE_TROCAS}.`}</TicoDiz>
          <Cartao titulo="Escolha o par">
            {pares.data.itens.map((p) => (
              <Pressable key={`${p.de.nome}-${p.para.nome}`} accessibilityRole="button" accessibilityLabel={`${p.de.nome} e ${p.para.nome}. ${fraseDoPar(p)}`}
                onPress={() => setPar(p)} style={({ pressed }) => [estilos.par, pressed && { opacity: 0.7 }]}>
                <Text style={estilos.nomes}>{`${p.de.nome} ⇄ ${p.para.nome}`}</Text>
                <View style={{ flex: 1 }}><Texto suave>{fraseDoPar(p)}</Texto></View>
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
    mutationFn: (trocas: number) => api.registrarTrocas(token!, { de: par.de.nome, para: par.para.nome, trocas }),
    onSuccess: () => Promise.all([...CHAVES_DA_PRATICA, ['trocas']].map((queryKey) => cliente.invalidateQueries({ queryKey }))),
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
    else if (r.clareza >= CLAREZA_MINIMA && contador.current.estranho(r.nome)) setAviso(`Soou ${r.nome}. Agora é ${pedido}.`);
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
          <Text style={estilos.medida} accessibilityLabel={fase === 'contando' ? `Começa em ${resta}` : `Faltam ${resta} segundos`}>{fase === 'contando' ? `Começa em ${resta}` : `${resta} s`}</Text>
          <Text style={estilos.medida}>{`${trocas()} ${trocas() === 1 ? 'troca' : 'trocas'}`}</Text>
        </View>
        <View style={estilos.centro}>
          <Text style={estilos.agora}>{agora().nome}</Text>
          <Texto suave>{`Depois: ${depois().nome}`}</Texto>
        </View>
        {comMicrofone
          ? <View accessibilityLiveRegion="polite"><Texto suave>{aviso ?? 'Estou ouvindo. Uma batida em cada acorde e deixe soar.'}</Texto></View>
          : <Botao titulo="Toquei limpo" desabilitado={fase !== 'valendo'} onPress={acertou} />}
        <Botao secundario titulo="Parar" onPress={() => setFase('pronto')} />
      </Cartao>
    );
  }
  return (
    <>
      {fase === 'fim' && (
        <Cartao destaque titulo={`${trocas()} ${trocas() === 1 ? 'troca' : 'trocas'} em um minuto`}>
          {guardar.isPending && <ActivityIndicator />}
          {guardar.data && <Texto claro>{fraseDoResultado(trocas(), guardar.data, vezesAntes)}</Texto>}
          {guardar.isError && <Texto claro>{`Não consegui guardar. ${guardar.error.message}`}</Texto>}
        </Cartao>
      )}
      {fase === 'fim' && guardar.isError && <Botao titulo="Guardar de novo" onPress={() => mutate(trocas())} />}
      <Cartao titulo={titulo}>
        <Forma acorde={par.de} />
        <Forma acorde={par.para} />
        <Texto suave>A corda mais fina fica em cima. O ✕ marca a corda que não se toca.</Texto>
        {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
        <Botao titulo={fase === 'fim' ? 'Mais um minuto, com o microfone' : 'Começar com o microfone'} desabilitado={guardar.isPending} onPress={() => void comecar(true)} />
        <Botao secundario titulo="Eu mesmo conto" desabilitado={guardar.isPending} onPress={() => void comecar(false)} />
        <Texto suave>O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.</Texto>
      </Cartao>
      {fase === 'fim' && guardar.isSuccess && <SeguirTreino depoisDe="trocas" />}
      <Botao secundario titulo="Escolher outro par" onPress={aoVoltar} />
    </>
  );
}

function Forma({ acorde: { nome, casas } }: { acorde: ParDeAcordes['de'] }) {
  const alvo = casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: 6 - i, casa }]));
  const visiveis = casasPara(alvo);
  const nomes = lerAcorde(nome)?.nomes;
  return (
    <View style={{ gap: espaco.p }}>
      <Text style={estilos.nomes}>{nome}</Text>
      <Braco afinacao={AFINACAO_VIOLAO} casas={visiveis[0] === 0 ? visiveis : [0, ...visiveis]} alvo={alvo} acertadas={[]} errada={null}
        abafadas={casas.flatMap((casa, i) => (casa === null ? [6 - i] : []))} aoTocar={(n) => { tocarNota(n, 1); }} nome={(n) => nomes?.[n % 12] ?? nomeNota(n)} />
    </View>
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
