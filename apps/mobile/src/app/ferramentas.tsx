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
import { criarSuavizador, lerAfinacao, TOLERANCIA_CENTS } from '@/lib/ensino/ferramentas';
import { Medidor } from '@/lib/ensino/medidor';
import { useEscuta } from '@/lib/ensino/microfone';
import { tocarNota } from '@/lib/ensino/som';
import { AFINACAO_VIOLAO } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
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
      <Stack.Screen options={{ headerShown: true, title: 'Ferramentas', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {alvo && subida}
      <Afinador />
      <Andamento compasso={compasso} aoTrocarCompasso={setCompasso} tocando={tocando === 'andamento'} aoAlternar={alternar('andamento')} />
      {!alvo && subida}
      <CartaoDoFundo />
      <CartaoAjusteDoSom />
    </Tela>
  );
}

// ---------- Afinador ----------

const AFINACOES = { violao: AFINACAO_VIOLAO, baixo: [28, 33, 38, 43], cromatico: null };
type Modo = keyof typeof AFINACOES;
/** O maior trecho dos ajustes: trocar de instrumento não precisa religar o microfone. */
const TRECHO = 8192;

function Afinador() {
  const [modo, setModo] = useState<Modo>('violao');
  const [lida, setLida] = useState<{ nota: number; cents: number } | null>(null);
  const suavizar = useRef(criarSuavizador());
  const mudoAte = useRef(0);
  const cordas = AFINACOES[modo];
  const ajuste = ajusteDe(cordas ?? AFINACAO_VIOLAO);

  const escuta = useEscuta(TRECHO, (buf, taxa, t) => {
    if (t < mudoAte.current) return;
    const hz = suavizar.current(t, alturaDe(buf, taxa, ajuste));
    setLida(hz === null ? null : lerAfinacao(hz, cordas));
  });
  const trocar = (m: Modo) => { setModo(m); setLida(null); suavizar.current = criarSuavizador(); };
  const ouvirCorda = (nota: number) => {
    // O microfone ouviria a própria referência e diria que está afinada.
    mudoAte.current = performance.now() + 1700;
    setLida(null);
    suavizar.current = criarSuavizador();
    tocarNota(nota, 1.5);
  };

  const dica = !escuta.ligado ? 'Ligue o microfone e toque uma corda por vez.'
    : !lida ? 'Toque a corda e deixe soar.'
      : Math.abs(lida.cents) <= TOLERANCIA_CENTS ? 'Afinada.'
        : lida.cents < 0 ? 'Está baixa: aperte devagar.' : 'Está alta: afrouxe um pouco.';

  return (
    <Cartao titulo="Afinador">
      <Pilulas valor={modo} aoEscolher={trocar}
        opcoes={[{ valor: 'violao', rotulo: 'Violão e guitarra' }, { valor: 'baixo', rotulo: 'Baixo' }, { valor: 'cromatico', rotulo: 'Qualquer nota' }]} />
      <Text style={estilos.nota}>{lida ? (cordas ? nomeNota(lida.nota) : nomeComOitava(lida.nota)) : '–'}</Text>
      <Medidor cents={lida?.cents ?? null} tolerancia={TOLERANCIA_CENTS} />
      <View accessibilityLiveRegion="polite"><Text style={estilos.dica}>{dica}</Text></View>
      {cordas && (
        <View style={estilos.cordas}>
          {cordas.map((nota, i) => {
            const ouvida = lida?.nota === nota;
            return (
              <Pressable key={nota} accessibilityRole="button" accessibilityLabel={`Ouvir a ${cordas.length - i}ª corda, ${nomeNota(nota)}${ouvida ? ', é a que está soando' : ''}`}
                onPress={() => ouvirCorda(nota)} style={[estilos.corda, ouvida && estilos.ouvida]}>
                <Text style={estilos.nomeCorda}>{nomeNota(nota)}</Text>
                <Text style={estilos.numero}>{`${cordas.length - i}ª`}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {cordas && <Texto suave>Toque numa corda aqui para ouvir a nota dela.</Texto>}
      {!escuta.ligado && <Botao titulo="Ligar o microfone" onPress={() => void escuta.ligar()} />}
      {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
      <Texto suave>O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.</Texto>
    </Cartao>
  );
}

// ---------- Metrônomo ----------

function Andamento({ compasso, aoTrocarCompasso, tocando, aoAlternar }: {
  compasso: CompassoExercicio; aoTrocarCompasso: (c: CompassoExercicio) => void; tocando: boolean; aoAlternar: () => void;
}) {
  const [bpm, setBpm] = useState(80);
  return (
    <Cartao titulo="Metrônomo">
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      <Pilulas valor={compasso} aoEscolher={aoTrocarCompasso} opcoes={CompassoExercicio.options.map((c) => ({ valor: c, rotulo: c }))} />
      <Metronomo bpm={bpm} compasso={compasso} tocando={tocando} aoAlternar={aoAlternar} />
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
