import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { nomeNota, notaDaCorda, notasDaForma } from '../ensino/avaliacao';
import { Braco, casasPara, type Posicao } from '../ensino/braco';
import { dedosNasTeclas, NUMERO_NA_TECLA } from '../ensino/dedos-do-acorde';
import { Instrumento3D } from '../ensino/em-3d/instrumento-3d';
import { dedoEm, dedosDaForma, poseDoAcorde } from '../ensino/em-3d/pose';
import type { OutraMao } from '../ensino/em-3d/tipos';
import { poseNoTeclado } from '../ensino/em-3d/pose-no-teclado';
import { Teclado3D } from '../ensino/em-3d/teclado-3d';
import { tocarNota } from '../ensino/som';
import { Tecladinho } from '../ensino/tecladinho';
import { VirarBraco } from '../ensino/virar-braco';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO, formasNoTeclado, formasNoViolao, lerAcorde, notasNoBaixo, type Forma } from './acorde';
import { Acao, Fila, Redondo } from './campos-musica';
import { dizerDedos } from './desenho-acorde';

type Instrumento = 'violao' | 'baixo' | 'teclado';
const nada = () => undefined;
/** Quem escolheu um instrumento continua nele no próximo acorde. */
let ultimo: Instrumento = 'violao';

/** Como se faz o acorde, no violão, no contrabaixo ou no teclado. */
export function ComoSeFaz({ acorde, mudo, soDesenho }: { acorde: string; mudo?: boolean; /** Sem a escolha do 3D. */ soDesenho?: boolean }) {
  const [instrumento, setInstrumento] = useState(ultimo);
  const lido = lerAcorde(acorde);
  // Acorde ou instrumento novo começa pela forma de sempre.
  const [escolhida, setEscolhida] = useState({ de: '', qual: 0 });
  const [soou, setSoou] = useState(0);
  const aqui = `${instrumento} ${acorde}`;
  const qual = escolhida.de === aqui ? escolhida.qual : 0;
  const noViolao = lido ? formasNoViolao(lido) : [];
  const noTeclado = lido ? formasNoTeclado(lido) : [];
  const forma = noViolao[instrumento === 'violao' ? qual : 0];
  const teclas = noTeclado[instrumento === 'teclado' ? qual : 0] ?? [];
  const quantas = instrumento === 'violao' ? noViolao.length : instrumento === 'teclado' ? noTeclado.length : 1;
  const notas = instrumento === 'violao' && forma ? notasDaForma(AFINACAO_VIOLAO, forma) : teclas;
  const nome = (nota: number) => lido?.nomes[nota % 12] ?? nomeNota(nota);
  const tocar = (nota: number) => { if (!mudo) tocarNota(nota, 1); };
  if (!lido) return <Texto>{tr('Ainda não sei mostrar este acorde.')}</Texto>;
  return (
    <>
      <Pilulas opcoes={[{ valor: 'violao', rotulo: tr('Violão') }, { valor: 'baixo', rotulo: tr('Contrabaixo') }, { valor: 'teclado', rotulo: tr('Teclado') }]} valor={instrumento} aoEscolher={(v) => { ultimo = v; setInstrumento(v); }} />
      {instrumento === 'teclado' ? <NoTeclado teclas={teclas} aoTocar={tocar} nome={nome} soDesenho={soDesenho} />
        : instrumento === 'baixo' ? <NoBaixo posicoes={notasNoBaixo(lido)} baixo={lido.baixo} aoTocar={tocar} nome={nome} soDesenho={soDesenho} />
        : forma ? <NoViolao forma={forma} aoTocar={tocar} nome={nome} soDesenho={soDesenho} soou={soou} /> : <Texto>{tr('Não achei uma posição confortável no violão. Veja as notas no teclado.')}</Texto>}
      {instrumento === 'teclado' && dedosNasTeclas(teclas) && <Texto suave>{tr('{0} Na mão direita.', NUMERO_NA_TECLA)}</Texto>}
      {instrumento === 'teclado' && quantas > 1 && (
        <Texto suave>{qual === 0 ? tr('Na posição de sempre, {0} fica embaixo.', nome(teclas[0]!)) : tr('{0}ª inversão: as mesmas notas, com {1} embaixo. A mão esquerda ou o baixo segura {2}.', qual, nome(teclas[0]!), nome(lido.baixo))}</Texto>
      )}
      {quantas > 1 && (
        <Fila>
          <Acao titulo={tr('Outra forma ({0} de {1})', qual + 1, quantas)} rotulo={tr('Ver outra forma. Esta é a {0} de {1}.', qual + 1, quantas)}
            aoTocar={() => setEscolhida({ de: aqui, qual: (qual + 1) % quantas })} />
        </Fila>
      )}
      <Texto suave>{tr('Notas: {0}. No contrabaixo: {1}.', [...new Set(notas.map(nome))].join(', '), nome(lido.baixo))}</Texto>
      {!mudo && <Fila><Acao titulo={tr('Ouvir o acorde')} aoTocar={() => { setSoou(soou + 1); notas.forEach((n) => tocarNota(n, 1.6, undefined, 0.6 / notas.length)); }} /></Fila>}
    </>
  );
}

/** O acorde tocado na cifra, por cima da música. `mudo` tira o som, para usar no meio do culto. */
export function VerAcorde({ acorde, mudo, aoFechar }: { acorde: string; mudo?: boolean; aoFechar: () => void }) {
  return (
    <Modal transparent visible animationType="fade" supportedOrientations={['portrait', 'landscape']} onRequestClose={aoFechar}>
      <View style={estilos.fundo}>
        <Pressable accessibilityLabel={tr('Fechar o acorde')} style={StyleSheet.absoluteFill} onPress={aoFechar} />
        <ScrollView style={estilos.folha} contentContainerStyle={estilos.conteudo}>
          <View style={estilos.topo}>
            <Text accessibilityRole="header" style={estilos.nome}>{acorde}</Text>
            <Redondo rotulo={tr('Fechar')} texto="✕" aoTocar={aoFechar} />
          </View>
          <ComoSeFaz acorde={acorde} mudo={mudo} soDesenho={mudo} />
        </ScrollView>
      </View>
    </Modal>
  );
}

export function NoTeclado({ teclas, aoTocar, nome, soDesenho }: { teclas: number[]; aoTocar: (nota: number) => void; nome: (nota: number) => string; soDesenho?: boolean }) {
  const dedos = dedosNasTeclas(teclas);
  const desenho = <Tecladinho notas={teclas} alvo={teclas} acertadas={[]} errada={null} aoTocar={aoTocar} aoSoltar={nada} nome={nome} dedos={dedos} />;
  return soDesenho ? desenho : <Teclado3D notas={teclas} pose={poseNoTeclado(teclas, dedos)} nome={nome} aoTocar={aoTocar}>{desenho}</Teclado3D>;
}

/** O baixista não monta o acorde: escolhe entre as notas dele, começando pela que segura a banda. */
export function NoBaixo({ posicoes, baixo, aoTocar, nome, soDesenho }: { posicoes: Posicao[]; baixo: number; aoTocar: (nota: number) => void; nome: (nota: number) => string; soDesenho?: boolean }) {
  const desenho = (
      <Braco afinacao={AFINACAO_BAIXO} casas={casasPara(posicoes)} alvo={posicoes} acertadas={[]} errada={null} aoTocar={aoTocar} nome={nome} tonica={baixo}
        acesa={(nota) => (nota % 12 === baixo ? tr('a nota do baixo') : tr('nota do acorde'))} />
  );
  const marcas = posicoes.map((p) => ({ ...p, texto: nome(notaDaCorda(AFINACAO_BAIXO, p.corda, p.casa)) }));
  const casas = posicoes.map((p) => p.casa).filter((c) => c > 0);
  return (
    <>
      {soDesenho ? desenho : <Instrumento3D instrumento="baixo" afinacao={AFINACAO_BAIXO} aoTocar={aoTocar} pose={{ dedos: null, posicao: casas.length ? Math.min(...casas) : 1, marcas, abafadas: [] }}>{desenho}</Instrumento3D>}
      <Texto suave>{tr('Toque uma nota por vez. O quadrado é {0}: comece por ela. As outras servem para caminhar. A corda mais fina fica em cima.', nome(baixo))}</Texto>
      <VirarBraco />
    </>
  );
}

/** Uma forma no braço, em desenho ou em 3D, com os dedos em palavras. */
export function NoViolao({ forma, aoTocar, nome, soDesenho, soou, soando, outraMao, instrumento = 'violao' }: { instrumento?: 'violao' | 'guitarra'; forma: Forma; aoTocar: (nota: number) => void; nome: (nota: number) => string; soDesenho?: boolean; soou: number | string; soando?: Posicao | null; /** A mão que toca, para quem mostra também o ritmo. */ outraMao?: OutraMao | null }) {
  const alvo = forma.flatMap((casa, i) => (casa === null ? [] : [{ corda: 6 - i, casa }]));
  const casas = casasPara(alvo);
  const desenho = (
      <Braco afinacao={AFINACAO_VIOLAO} casas={casas[0] === 0 ? casas : [0, ...casas]} alvo={alvo} acertadas={[]} errada={null} aoTocar={aoTocar} nome={nome} dedoEm={dedoEm(dedosDaForma(forma))} destaque={soando ? [soando] : []}
        abafadas={forma.flatMap((casa, i) => (casa === null ? [6 - i] : []))} />
  );
  return (
    <>
      {/* No meio do culto fica só o desenho, que abre na hora. */}
      {soDesenho ? desenho : <Instrumento3D instrumento={instrumento} afinacao={AFINACAO_VIOLAO} aoTocar={aoTocar} pose={poseDoAcorde(forma)} soou={soou || null} soando={soando} outraMao={outraMao}>{desenho}</Instrumento3D>}
      {dizerDedos(forma) && <Texto>{dizerDedos(forma)}</Texto>}
      <Texto suave>{tr('A corda mais fina fica em cima. O ✕ marca a corda que não se toca.')}</Texto>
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
