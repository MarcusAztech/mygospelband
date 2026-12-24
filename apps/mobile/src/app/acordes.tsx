import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { nomeNota } from '@/lib/ensino/avaliacao';
import { Braco, type Posicao } from '@/lib/ensino/braco';
import { dedosNasTeclas, NUMERO_NA_TECLA } from '@/lib/ensino/dedos-do-acorde';
import { Instrumento3D } from '@/lib/ensino/em-3d/instrumento-3d';
import { alcanca, dedoEm, dedosDaForma, poseDasNotas, poseDoAcorde } from '@/lib/ensino/em-3d/pose';
import { poseNoTeclado } from '@/lib/ensino/em-3d/pose-no-teclado';
import { useInstrumentoDaTela } from '@/lib/ensino/em-3d/qual-instrumento';
import { Teclado3D } from '@/lib/ensino/em-3d/teclado-3d';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { JEITOS } from '@/lib/ensino/improviso';
import { MinhaSequencia } from '@/lib/ensino/minha-sequencia';
import { tocarAcordes, tocarNota } from '@/lib/ensino/som';
import { Tecladinho } from '@/lib/ensino/tecladinho';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { AFINACAO_VIOLAO, lerAcorde } from '@/lib/musicas/acorde';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { apertar, formaDaMao, montarNome, nomesDasNotas, notasDaMao, RAIZES, TIPOS_DE_ACORDE, type TipoDeAcorde } from '@/lib/musicas/nome-do-acorde';
import { ComoSeFaz } from '@/lib/musicas/ver-acorde';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

type Modo = 'ver' | 'descobrir' | 'tocar';

/** Consulta de acordes, do nome para a mão e da mão para o nome, e a sequência da pessoa tocada pela banda. Não pede login nem internet. */
export default function TelaAcordes() {
  const { modo: pedido, acordes, bpm, compasso, cada, fora, jeito } = useLocalSearchParams<{ modo?: string; acordes?: string; bpm?: string; compasso?: string; cada?: string; fora?: string; jeito?: string }>();
  const [modo, setModo] = useState<Modo>(pedido === 'descobrir' || pedido === 'tocar' ? pedido : 'ver');
  const [nome, setNome] = useState('C');
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Acordes'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Pilulas valor={modo} aoEscolher={setModo} opcoes={[{ valor: 'ver', rotulo: tr('Como se faz') }, { valor: 'descobrir', rotulo: tr('Que acorde é este?') }, { valor: 'tocar', rotulo: tr('Tocar em sequência') }]} />
      {modo === 'ver' && <Consulta nome={nome} aoMudar={setNome} />}
      {modo === 'descobrir' && <Descobrir aoVer={(n) => { setNome(n); setModo('ver'); }} />}
      {modo === 'tocar' && <MinhaSequencia inicial={acordes} noBpm={Number(bpm) > 0 ? limitarBpm(Number(bpm)) : undefined} noCompasso={compasso === '3/4' || compasso === '6/8' ? compasso : undefined} noCada={cada === '2' ? cada : undefined}
        semParte={fora === 'bateria' || fora === 'baixo' || fora === 'acordes' ? fora : null} noJeito={JEITOS.find((j) => j === jeito)} />}
    </Tela>
  );
}

function Consulta({ nome, aoMudar }: { nome: string; aoMudar: (n: string) => void }) {
  const limpo = nome.trim();
  const raiz = RAIZES.find((r) => r === /^[A-G][#b]?/.exec(limpo)?.[0]) ?? null;
  const tipo = raiz && (TIPOS_DE_ACORDE.find((t) => montarNome(raiz, t.valor) === limpo)?.valor ?? null);
  return (
    <>
      <Cartao titulo={tr('Escolha o acorde')}>
        <Pilulas valor={raiz} aoEscolher={(r) => aoMudar(montarNome(r, tipo ?? 'maior'))} opcoes={RAIZES.map((r) => ({ valor: r, rotulo: r.replace('b', '♭') }))} />
        <Pilulas<TipoDeAcorde> valor={tipo} aoEscolher={(t) => aoMudar(montarNome(raiz ?? 'C', t))} opcoes={TIPOS_DE_ACORDE.map(({ valor, rotulo }) => ({ valor, rotulo }))} />
        <Campo value={nome} onChangeText={aoMudar} placeholder={tr('Ex.: D/F#, G7(9), Bm7(b5)')} accessibilityLabel={tr('Escrever o acorde como na cifra')} autoCorrect={false} autoCapitalize="sentences" />
        <Texto suave>{tr('Ou escreva como está na cifra, com barra e tudo.')}</Texto>
      </Cartao>
      {!!limpo && (
        <Cartao titulo={limpo}>
          {lerAcorde(limpo) ? <ComoSeFaz acorde={limpo} /> : <Aviso>{tr('Não entendi este acorde. Comece pela letra maiúscula, como em Am7 ou D/F#.')}</Aviso>}
        </Cartao>
      )}
    </>
  );
}

const TECLAS = [48, 71];
const TRECHOS = { '1': 1, '5': 5, '8': 8 };
type Trecho = keyof typeof TRECHOS;
const nada = () => undefined;

function Descobrir({ aoVer }: { aoVer: (nome: string) => void }) {
  const [instrumento, setInstrumento] = useState<'violao' | 'teclado'>('violao');
  const [trecho, setTrecho] = useState<Trecho>('1');
  const [mao, setMao] = useState<Posicao[]>([]);
  const [teclas, setTeclas] = useState<number[]>([]);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);

  const notas = instrumento === 'violao' ? notasDaMao(mao) : [...teclas].sort((a, b) => a - b);
  const [nome, ...outros] = nomesDasNotas(notas);
  const lido = nome ? lerAcorde(nome) : null;
  const nomear = (n: number) => lido?.nomes[n % 12] ?? nomeNota(n);
  const de = TRECHOS[trecho];
  const casas = [0, ...Array.from({ length: 5 }, (_, i) => de + i)];
  const desenhado = useInstrumentoDaTela(AFINACAO_VIOLAO);
  const forma = formaDaMao(mao);
  const chega = alcanca(forma);
  const naCorda = (nota: number, onde: Posicao) => { if (!mao.some((d) => d.corda === onde.corda && d.casa === onde.casa)) tocarNota(nota, 1); setMao(apertar(mao, onde)); };
  const naTecla = (n: number) => { if (!teclas.includes(n)) tocarNota(n, 1); setTeclas(teclas.includes(n) ? teclas.filter((t) => t !== n) : [...teclas, n]); };
  const dedos = dedosNasTeclas(teclas);
  const foraDaTela = mao.filter((d) => !casas.includes(d.casa));
  return (
    <>
      <Cartao titulo={tr('Marque o que você está tocando')}>
        <Pilulas valor={instrumento} aoEscolher={setInstrumento} opcoes={[{ valor: 'violao', rotulo: tr('Violão e guitarra') }, { valor: 'teclado', rotulo: tr('Teclado') }]} />
        {instrumento === 'violao' ? (
          <>
            <Pilulas valor={trecho} aoEscolher={setTrecho} opcoes={(Object.keys(TRECHOS) as Trecho[]).map((t) => ({ valor: t, rotulo: tr('Casas {0} a {1}', TRECHOS[t], TRECHOS[t] + 4) }))} />
            <Instrumento3D instrumento={desenhado} afinacao={AFINACAO_VIOLAO} aoTocar={naCorda} pose={{ ...(mao.length && chega ? poseDoAcorde(forma) : poseDasNotas(mao, de, false)), enquadra: [de, de + 4] }}>
              <Braco afinacao={AFINACAO_VIOLAO} casas={casas} alvo={mao} acertadas={[]} errada={null} nome={nomear} aoTocar={naCorda} dedoEm={dedoEm(chega ? dedosDaForma(forma) : null)} />
            </Instrumento3D>
            {!chega && <Texto suave>{tr('Uma mão só não alcança tudo isso. Confira as casas marcadas.')}</Texto>}
            <Texto suave>{tr('Toque em cada corda que soa, até nas soltas. A mais fina fica em cima. Toque de novo para tirar.')}</Texto>
            {foraDaTela.length > 0 && <Texto suave>{tr('Também marcadas: {0}.', foraDaTela.map((d) => tr('corda {0}, casa {1}', d.corda, d.casa)).join('; '))}</Texto>}
            <VirarBraco />
          </>
        ) : (
          <>
            <Teclado3D notas={TECLAS} pose={{ ...poseNoTeclado(teclas, dedos), enquadra: TECLAS }} nome={nomear} aoTocar={naTecla}>
              <Tecladinho notas={TECLAS} alvo={teclas} acertadas={[]} errada={null} aoSoltar={nada} nome={nomear} acesa="marcada" dedos={dedos} aoTocar={naTecla} />
            </Teclado3D>
            {dedos && <Texto suave>{NUMERO_NA_TECLA}</Texto>}
            <Texto suave>{tr('Toque em cada tecla do acorde. Toque de novo para tirar.')}</Texto>
          </>
        )}
        {notas.length > 0 && <Fila><Acao titulo={tr('Limpar')} aoTocar={() => (instrumento === 'violao' ? setMao([]) : setTeclas([]))} /></Fila>}
      </Cartao>
      <Cartao titulo={tr('O nome dele')}>
        <View accessibilityLiveRegion="polite" style={{ gap: espaco.p }}>
          {nome ? (
            <>
              <Text style={estilos.nome}>{nome}</Text>
              <Texto suave>{tr('Notas: {0}.', [...new Set(notas.map(nomear))].join(', '))}</Texto>
              {outros.length > 0 && <Texto suave>{tr('Também pode se chamar {0}. Depende da música.', outros.join(' ou '))}</Texto>}
            </>
          ) : (
            <Texto>{notas.length < 2 ? tr('Marque pelo menos três notas diferentes.') : tr('Ainda não formou um acorde que eu conheça. Confira as notas ou marque mais uma.')}</Texto>
          )}
        </View>
        {notas.length > 1 && <Botao variante="ambar" titulo={tr('Ouvir')} onPress={() => { parar.current?.(); parar.current = tocarAcordes([{ notas, em: 0, dura: 1.8 }]); }} />}
        {nome && <Botao secundario titulo={tr('Ver como se faz {0}', nome)} onPress={() => aoVer(nome)} />}
      </Cartao>
    </>
  );
}

const estilos = StyleSheet.create({ nome: { fontFamily: fontes.tituloForte, fontSize: 44, color: cores.primariaTexto, textAlign: 'center' } });
