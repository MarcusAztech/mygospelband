import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { nomeNota, notasDaForma } from '../ensino/avaliacao';
import { Braco, casasPara } from '../ensino/braco';
import { tocarNota } from '../ensino/som';
import { Tecladinho } from '../ensino/tecladinho';
import { VirarBraco } from '../ensino/virar-braco';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { AFINACAO_VIOLAO, formaNoViolao, lerAcorde, notasNoTeclado, type Forma } from './acorde';
import { Acao, Fila, Redondo } from './campos-musica';

type Instrumento = 'violao' | 'teclado';
const nada = () => undefined;
/** Quem escolheu teclado continua no teclado no próximo acorde. */
let ultimo: Instrumento = 'violao';

/** Como se faz o acorde, no violão ou no teclado. */
export function ComoSeFaz({ acorde, mudo }: { acorde: string; mudo?: boolean }) {
  const [instrumento, setInstrumento] = useState(ultimo);
  const lido = lerAcorde(acorde);
  const forma = lido && formaNoViolao(lido);
  const teclas = lido ? notasNoTeclado(lido) : [];
  const notas = instrumento === 'violao' && forma ? notasDaForma(AFINACAO_VIOLAO, forma) : teclas;
  const nome = (nota: number) => lido?.nomes[nota % 12] ?? nomeNota(nota);
  const tocar = (nota: number) => { if (!mudo) tocarNota(nota, 1); };
  if (!lido) return <Texto>Ainda não sei mostrar este acorde.</Texto>;
  return (
    <>
      <Pilulas opcoes={[{ valor: 'violao', rotulo: 'Violão' }, { valor: 'teclado', rotulo: 'Teclado' }]} valor={instrumento} aoEscolher={(v) => { ultimo = v; setInstrumento(v); }} />
      {instrumento === 'teclado' ? <Tecladinho notas={teclas} alvo={teclas} acertadas={[]} errada={null} aoTocar={tocar} aoSoltar={nada} nome={nome} />
        : forma ? <NoViolao forma={forma} aoTocar={tocar} nome={nome} /> : <Texto>Não achei uma posição confortável no violão. Veja as notas no teclado.</Texto>}
      <Texto suave>{`Notas: ${[...new Set(notas.map(nome))].join(', ')}. No contrabaixo: ${nome(lido.baixo)}.`}</Texto>
      {!mudo && <Fila><Acao titulo="Ouvir o acorde" aoTocar={() => notas.forEach((n) => tocarNota(n, 1.6, undefined, 0.6 / notas.length))} /></Fila>}
    </>
  );
}

/** O acorde tocado na cifra, por cima da música. `mudo` tira o som, para usar no meio do culto. */
export function VerAcorde({ acorde, mudo, aoFechar }: { acorde: string; mudo?: boolean; aoFechar: () => void }) {
  return (
    <Modal transparent visible animationType="fade" supportedOrientations={['portrait', 'landscape']} onRequestClose={aoFechar}>
      <View style={estilos.fundo}>
        <Pressable accessibilityLabel="Fechar o acorde" style={StyleSheet.absoluteFill} onPress={aoFechar} />
        <ScrollView style={estilos.folha} contentContainerStyle={estilos.conteudo}>
          <View style={estilos.topo}>
            <Text accessibilityRole="header" style={estilos.nome}>{acorde}</Text>
            <Redondo rotulo="Fechar" texto="✕" aoTocar={aoFechar} />
          </View>
          <ComoSeFaz acorde={acorde} mudo={mudo} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function NoViolao({ forma, aoTocar, nome }: { forma: Forma; aoTocar: (nota: number) => void; nome: (nota: number) => string }) {
  const alvo = forma.flatMap((casa, i) => (casa === null ? [] : [{ corda: 6 - i, casa }]));
  const casas = casasPara(alvo);
  return (
    <>
      <Braco afinacao={AFINACAO_VIOLAO} casas={casas[0] === 0 ? casas : [0, ...casas]} alvo={alvo} acertadas={[]} errada={null} aoTocar={aoTocar} nome={nome}
        abafadas={forma.flatMap((casa, i) => (casa === null ? [6 - i] : []))} />
      <Texto suave>A corda mais fina fica em cima. O ✕ marca a corda que não se toca.</Texto>
      <VirarBraco />
    </>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  folha: { width: '100%', maxWidth: 560, maxHeight: '88%', flexGrow: 0, backgroundColor: cores.cartao, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  conteudo: { padding: espaco.m, gap: espaco.m },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nome: { fontFamily: fontes.titulo, fontSize: 30, color: cores.texto },
});
