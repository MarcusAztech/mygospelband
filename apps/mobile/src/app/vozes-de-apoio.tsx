import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { fraseDaContagem, useBandaNosAcordes } from '@/lib/ensino/acompanhamento';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { medida } from '@/lib/ensino/compasso';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { nomeNosAcordes } from '@/lib/ensino/dedilhado';
import { EscreverSequencia, useSequencia } from '@/lib/ensino/escrever-sequencia';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import type { CompassoDaBanda } from '@/lib/ensino/improviso';
import { trechosDe } from '@/lib/ensino/trechos';
import { audio, tocarNota } from '@/lib/ensino/som';
import { CantoNoInstrumento, VerVozNoInstrumento } from '@/lib/ensino/ver-voz-no-instrumento';
import { fraseDoPasso, type QuemCanta, type Registro, sonsComAsVozes, VOZES_DE_APOIO, type VozDeApoio, vozesDosAcordes } from '@/lib/ensino/vozes-de-apoio';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { cores, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const NOMES: Record<VozDeApoio, string> = { aguda: tr('Aguda'), meio: tr('Do meio'), grave: tr('Grave') };
/** Na tela, a aguda vem primeiro, como na partitura. */
const NA_TELA = [...VOZES_DE_APOIO].reverse();

/** Três vozes de apoio para os acordes da pessoa: escolher a sua, ouvir e cantar com a banda. Não ouve nem grava. */
export default function TelaVozesDeApoio() {
  const vindo = useLocalSearchParams<{ acordes?: string; bpm?: string; compasso?: string }>();
  const { texto, setTexto, acordes, compassos, naoEntendi } = useSequencia(vindo.acordes);
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [registro, setRegistro] = useState<Registro>('agudas');
  const [voz, setVoz] = useState<VozDeApoio>('meio');
  const [quem, setQuem] = useState<QuemCanta>('minha');
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);

  const minha = VOZES_DE_APOIO.indexOf(voz);
  const vozes = useMemo(() => vozesDosAcordes(acordes, registro), [acordes, registro]);
  const daMinha = useMemo(() => vozes.map((v) => v[minha]!), [vozes, minha]);
  const trechos = useMemo(() => trechosDe(compassos, compasso), [compassos, compasso]);
  const doAcorde = useCallback((i: number, agora: number) => sonsComAsVozes(acordes[i]!, vozes[i]!, minha, agora, compasso, quem), [acordes, vozes, minha, compasso, quem]);
  const { vez, daVez } = useBandaNosAcordes({ trechos, compasso, bpm, tocando, passos: medida(compasso).passosPorCompasso, doAcorde });

  const comSom = (fazer: () => void) => { const pode = !!audio(); setSemSom(!pode); if (pode) fazer(); };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Vozes de apoio'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica={tr('Escreva os acordes e veja três vozes para cantar junto. Cada acorde vale um compasso.')} texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {acordes.length > 0 && (
        <Cartao titulo={tr('As três vozes')}>
          <Texto suave>{tr('Quem vai cantar')}</Texto>
          <Pilulas valor={registro} aoEscolher={setRegistro} opcoes={[{ valor: 'agudas', rotulo: tr('Vozes agudas') }, { valor: 'graves', rotulo: tr('Vozes graves') }]} />
          <Texto suave>{tr('A minha voz')}</Texto>
          <Pilulas valor={voz} aoEscolher={setVoz} opcoes={NA_TELA.map((v) => ({ valor: v, rotulo: NOMES[v] }))} />
          <View style={estilos.tabela}>
            <View style={estilos.linha} aria-hidden>
              <Text style={[estilos.cabeca, estilos.acorde]}>{tr('Acorde')}</Text>
              {NA_TELA.map((v) => <Text key={v} style={[estilos.cabeca, estilos.coluna]}>{NOMES[v]}</Text>)}
            </View>
            {acordes.map((acorde, i) => {
              const nomes = lerAcorde(acorde)!.nomes;
              const nota = (v: VozDeApoio) => { const n = vozes[i]![VOZES_DE_APOIO.indexOf(v)]!; return nomes[n % 12] ?? nomeNaAula(n); };
              const passo = i ? fraseDoPasso(vozes[i - 1]![minha]!, vozes[i]![minha]!) : tr('começa aqui');
              return (
                <View key={i} style={[estilos.linha, estilos.compasso, i === daVez && estilos.agora]} role="img"
                  aria-label={`${acorde}: ${NA_TELA.map((v) => `${NOMES[v].toLowerCase()} ${nota(v)}`).join(', ')}. A sua ${passo}.`}>
                  <Text style={[estilos.nome, estilos.acorde]} numberOfLines={1}>{acorde}</Text>
                  {NA_TELA.map((v) => (
                    <View key={v} style={[estilos.coluna, estilos.celula, v === voz && estilos.minha]}>
                      <Text style={[estilos.nota, v === voz && estilos.notaMinha]}>{nota(v)}</Text>
                      {v === voz && <Text style={estilos.passo}>{passo}</Text>}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
          {tocando ? <VerVozNoInstrumento nota={daMinha[daVez ?? 0]!} nome={nomeNosAcordes([{ nome: acordes[daVez ?? 0]! }])} sem={tr('Só o nome')} aoTocar={(n) => { tocarNota(n, 1); }} /> : (
            <>
              <Texto forte>{tr('A minha voz no instrumento')}</Texto>
              <CantoNoInstrumento notas={daMinha} nome={nomeNosAcordes(acordes.map((nome) => ({ nome })))} titulo={tr('Ouvir a minha voz inteira')} />
            </>
          )}
          <Fila><Acao titulo={tr('Ouvir a minha primeira nota')} aoTocar={() => comSom(() => { setTocando(false); tocarNota(vozes[0]![minha]!, 2); })} /></Fila>
          <Texto suave>{tr('O que o app canta')}</Texto>
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'minha', rotulo: tr('Só a minha') }, { valor: 'todas', rotulo: tr('As três') }, { valor: 'outras', rotulo: tr('As outras duas') }]} />
          <ControleBpm bpm={bpm} aoMudar={setBpm} />
          <Botao variante="ambar" titulo={tocando ? tr('Parar a banda') : tr('Cantar com a banda')} onPress={() => (tocando ? setTocando(false) : comSom(() => setTocando(true)))} />
          {vez && vez.compasso < 0 && <Texto forte>{fraseDaContagem(compasso)}</Texto>}
          {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
          <Texto suave>{tr('Aprenda a sua sozinha, depois cante com as outras duas. Se ficou alto ou baixo demais, suba ou desça o tom lá em cima. O app não ouve nem dá nota aqui.')}</Texto>
        </Cartao>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  tabela: { gap: 4 },
  linha: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  compasso: { borderRadius: raio.campo, borderWidth: 2, borderColor: 'transparent' },
  agora: { borderColor: cores.primaria },
  acorde: { width: 72, paddingLeft: 4 },
  coluna: { flex: 1, textAlign: 'center' },
  cabeca: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  celula: { minHeight: 44, borderRadius: raio.campo, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center', padding: 2 },
  minha: { backgroundColor: cores.primariaClara },
  nota: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.textoSuave },
  notaMinha: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
  passo: { fontFamily: fontes.textoMedio, fontSize: 11, color: cores.primariaTexto, textAlign: 'center' },
});
