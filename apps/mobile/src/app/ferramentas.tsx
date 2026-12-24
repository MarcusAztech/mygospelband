import { tr } from '@/lib/idioma';
import { CompassoExercicio } from '@mgb/contratos';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { CartaoAjusteDoSom } from '@/lib/ensino/ajuste-do-som';
import { ajusteDe, alturaDe } from '@/lib/ensino/altura';
import { nomeNota } from '@/lib/ensino/avaliacao';
import { nomeComOitava } from '@/lib/ensino/extensao';
import { CartaoSubida } from '@/lib/ensino/cartao-subida';
import { BaterAndamento, ControleBpm } from '@/lib/ensino/controle-bpm';
import { AFINACOES, criarSuavizador, lerAfinacao, TOLERANCIA_CENTS } from '@/lib/ensino/ferramentas';
import { Medidor } from '@/lib/ensino/medidor';
import { useEscuta } from '@/lib/ensino/microfone';
import { tocarNota } from '@/lib/ensino/som';
import { AFINACAO_VIOLAO } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { EspontaneoDoFundo } from '@/lib/musicas/espontaneo-tela';
import { CartaoDoFundo } from '@/lib/musicas/fundo-continuo';
import { Metronomo } from '@/lib/musicas/metronomo';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Afinador, metrônomo e fundo contínuo para usar a qualquer hora: não pedem login nem internet. */
export default function TelaFerramentas() {
  // Quem vem do treino de uma música traz a velocidade e o compasso dela, e já quer subir até lá.
  const { ate, compasso: pedido } = useLocalSearchParams<{ ate?: string; compasso?: string }>();
  const alvo = Number(ate) > 0 ? Number(ate) : undefined;
  const [compasso, setCompasso] = useState<CompassoExercicio>(CompassoExercicio.safeParse(pedido).data ?? '4/4');
  /** Um metrônomo por vez. */
  const [tocando, setTocando] = useState<'andamento' | 'subida' | null>(null);
  const alternar = (qual: 'andamento' | 'subida') => () => setTocando((t) => (t === qual ? null : qual));
  const subida = <CartaoSubida alvo={alvo} compasso={compasso} tocando={tocando === 'subida'} aoAlternar={alternar('subida')} />;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Ferramentas'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {alvo && subida}
      <Afinador />
      <Andamento compasso={compasso} aoTrocarCompasso={setCompasso} tocando={tocando === 'andamento'} aoAlternar={alternar('andamento')} />
      {!alvo && subida}
      <CartaoDoFundo />
      <EspontaneoDoFundo />
      <CartaoAjusteDoSom />
    </Tela>
  );
}

// ---------- Afinador ----------

type Modo = keyof typeof AFINACOES | 'cromatico';
/** O maior trecho dos ajustes: trocar de instrumento não precisa religar o microfone. */
const TRECHO = 8192;

function Afinador() {
  const [modo, setModo] = useState<Modo>('violao');
  const [qual, setQual] = useState('comum');
  const [lida, setLida] = useState<{ nota: number; cents: number } | null>(null);
  const suavizar = useRef(criarSuavizador());
  const mudoAte = useRef(0);
  const afinacoes = modo === 'cromatico' ? [] : AFINACOES[modo];
  const cordas = afinacoes.find((a) => a.valor === qual)?.notas ?? null;
  const ajuste = ajusteDe(cordas ?? AFINACAO_VIOLAO);

  const escuta = useEscuta(TRECHO, (buf, taxa, t) => {
    if (t < mudoAte.current) return;
    const hz = suavizar.current(t, alturaDe(buf, taxa, ajuste));
    setLida(hz === null ? null : lerAfinacao(hz, cordas));
  });
  const limpar = () => { setLida(null); suavizar.current = criarSuavizador(); };
  const trocar = (m: Modo) => { setModo(m); setQual('comum'); limpar(); };
  const trocarAfinacao = (v: string) => { setQual(v); limpar(); };
  const ouvirCorda = (nota: number) => {
    // O microfone ouviria a própria referência e diria que está afinada.
    mudoAte.current = performance.now() + 1700;
    limpar();
    tocarNota(nota, 1.5);
  };

  const dica = !escuta.ligado ? tr('Ligue o microfone e toque uma corda por vez.')
    : !lida ? tr('Toque a corda e deixe soar.')
      : Math.abs(lida.cents) <= TOLERANCIA_CENTS ? tr('Afinada.')
        : lida.cents < 0 ? tr('Está baixa: aperte devagar.') : tr('Está alta: afrouxe um pouco.');

  return (
    <Cartao titulo={tr('Afinador')}>
      <Pilulas valor={modo} aoEscolher={trocar}
        opcoes={[{ valor: 'violao', rotulo: tr('Violão e guitarra') }, { valor: 'baixo', rotulo: tr('Baixo') }, { valor: 'cromatico', rotulo: tr('Qualquer nota') }]} />
      {cordas && <Pilulas valor={qual} aoEscolher={trocarAfinacao} opcoes={afinacoes} />}
      <Text style={estilos.nota}>{lida ? (cordas ? nomeNota(lida.nota) : nomeComOitava(lida.nota)) : '–'}</Text>
      <Medidor cents={lida?.cents ?? null} tolerancia={TOLERANCIA_CENTS} />
      <View accessibilityLiveRegion="polite"><Text style={estilos.dica}>{dica}</Text></View>
      {cordas && (
        <View style={estilos.cordas}>
          {cordas.map((nota, i) => {
            const ouvida = lida?.nota === nota;
            return (
              <Pressable key={nota} accessibilityRole="button" accessibilityLabel={tr('Ouvir a {0}ª corda, {1}{2}', cordas.length - i, nomeNota(nota), ouvida ? tr(', é a que está soando') : '')}
                onPress={() => ouvirCorda(nota)} style={[estilos.corda, ouvida && estilos.ouvida]}>
                <Text style={estilos.nomeCorda}>{nomeNota(nota)}</Text>
                <Text style={estilos.numero}>{tr('{0}ª', cordas.length - i)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {cordas && <Texto suave>{tr('Toque numa corda aqui para ouvir a nota dela.')}</Texto>}
      {!escuta.ligado && <Botao titulo={tr('Ligar o microfone')} onPress={() => void escuta.ligar()} />}
      {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
      <Texto suave>{tr('O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Texto>
    </Cartao>
  );
}

// ---------- Metrônomo ----------

type Divisao = (typeof DIVISOES)[number]['valor'];
const DIVISOES = (['1', '2', '3', '4'] as const).map((valor) => ({ valor, rotulo: valor }));

function Andamento({ compasso, aoTrocarCompasso, tocando, aoAlternar }: {
  compasso: CompassoExercicio; aoTrocarCompasso: (c: CompassoExercicio) => void; tocando: boolean; aoAlternar: () => void;
}) {
  const [bpm, setBpm] = useState(80);
  const [divisao, setDivisao] = useState<Divisao>('1');
  // Em 6/8 e 12/8 cada pulso já tem três partes por dentro.
  const divisoes = compasso.endsWith('/8') ? DIVISOES.filter((d) => d.valor === '1' || d.valor === '3') : DIVISOES;
  const valem = divisoes.some((d) => d.valor === divisao) ? divisao : '1';
  return (
    <Cartao titulo={tr('Metrônomo')}>
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      <Pilulas valor={compasso} aoEscolher={aoTrocarCompasso} opcoes={CompassoExercicio.options.map((c) => ({ valor: c, rotulo: c }))} />
      <Texto suave>{tr('Cliques em cada tempo')}</Texto>
      <Pilulas valor={valem} aoEscolher={setDivisao} opcoes={divisoes} />
      <Metronomo partes={Number(valem)} bpm={bpm} compasso={compasso} tocando={tocando} aoAlternar={aoAlternar} />
      <BaterAndamento aoMudar={setBpm} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  nota: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto, textAlign: 'center' },
  dica: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, textAlign: 'center' },
  cordas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: espaco.p - 2 },
  corda: { minWidth: 42, minHeight: 48, borderRadius: 14, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center' },
  ouvida: { borderColor: cores.primaria, borderWidth: 4 },
  nomeCorda: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  numero: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
