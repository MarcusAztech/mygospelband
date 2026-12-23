import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, useVoltas } from '@/lib/ensino/acompanhamento';
import { useCanhoto } from '@/lib/ensino/canhoto';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { baquetasNoRudimento } from '@/lib/ensino/em-3d/baquetas';
import { Baquetas3D } from '@/lib/ensino/em-3d/bateria-3d';
import { maosDe, RUDIMENTOS, sonsDoRudimento } from '@/lib/ensino/rudimentos';
import { audio } from '@/lib/ensino/som';
import { BotaoDeAquecer, useAquecimento } from '@/lib/ensino/usar-aquecimento';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Compassos antes de subir a velocidade: menos que isso não dá tempo de firmar. */
const POR_VOLTA = 4;
const CLIQUES = 4;
const ids = RUDIMENTOS.map((r) => r.id);

/** Exercícios de mão da bateria: a mão de cada toque, com exemplo e velocidade que sobe. Não pede login, bateria nem internet. */
export default function TelaMaos() {
  const { exercicio } = useLocalSearchParams<{ exercicio?: string }>();
  const [id, setId] = useState((RUDIMENTOS.find((x) => x.id === exercicio) ?? RUDIMENTOS[0]!).id);
  const [comeca, setComeca] = useState<'D' | 'E'>(useCanhoto() ? 'E' : 'D');
  const [ouvir, setOuvir] = useState<'exemplo' | 'pulso'>('exemplo');
  const [bpm, setBpm] = useState(60);
  const [sobe, setSobe] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const r = RUDIMENTOS.find((x) => x.id === id)!;
  const maos = useMemo(() => maosDe(r, comeca === 'E'), [r, comeca]);
  const sons = useCallback((_: number, agora: number) => sonsDoRudimento(r, agora, ouvir === 'exemplo'), [r, ouvir]);
  const vez = useVoltas({ bpm, sobe, porVolta: POR_VOLTA, tempos: r.tempos }, CLIQUES, tocando, sons, maos.length);
  const [aquecimento, setAquecimento] = useAquecimento({ ids, id, vez, tempos: r.tempos, bpm, trocar: setId, parar: () => setTocando(false) });
  const toque = vez && vez.compasso >= 0 ? vez.passo : null;
  const porTempo = maos.length / r.tempos;

  const tocar = (aquecer: boolean) => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (!pode) return;
    // Aquecendo, a velocidade fica parada: subir é outro treino.
    if (aquecer) { setSobe(0); setId(ids[0]!); }
    setAquecimento(aquecer ? 'aquecendo' : 'nao');
    setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Exercícios de mão', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Cartao titulo="Qual exercício?">
        <Texto>Dá para treinar na caixa, na borracha ou até na almofada. Aqui não tem nota: ouça se as duas mãos soam iguais.</Texto>
        <Pilulas valor={id} aoEscolher={setId} opcoes={RUDIMENTOS.map((x) => ({ valor: x.id, rotulo: x.nome }))} />
      </Cartao>
      <Cartao titulo={r.nome}>
        <Texto>{r.explica}</Texto>
        <Baquetas3D naCaixa pose={baquetasNoRudimento(maos, r.acentos, toque)} vez={`${vez?.compasso} ${toque}`} diz={`As duas mãos na caixa: ${r.nome}.`}
          nota="D é a mão direita e E é a esquerda. A baqueta que sobe mais prepara o toque forte.">{null}</Baquetas3D>
        <View style={{ gap: espaco.p }}>
          {Array.from({ length: r.tempos }, (_, t) => {
            const doTempo = maos.slice(t * porTempo, (t + 1) * porTempo);
            const forte = (i: number) => r.acentos.includes(t * porTempo + i);
            return (
              <View key={t} style={estilos.linha} role="img" aria-label={`Tempo ${t + 1}: ${doTempo.map((m, i) => `${m === 'D' ? 'direita' : 'esquerda'}${forte(i) ? ' forte' : ''}`).join(', ')}`}>
                <Text style={estilos.tempo}>{t + 1}</Text>
                {doTempo.map((m, i) => {
                  const agora = toque === t * porTempo + i;
                  return (
                    <View key={i} style={[estilos.toque, m === 'E' && estilos.esquerda, agora && estilos.agora]}>
                      <Text style={[estilos.sinal, agora && { color: cores.sobrePrimaria }]}>{forte(i) ? '>' : ' '}</Text>
                      <Text style={[estilos.mao, agora && { color: cores.sobrePrimaria }]}>{m}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
        <Texto suave>{'D é a mão direita e E é a esquerda. O sinal > marca o toque mais forte. Cada linha é um tempo.'}</Texto>
        <Texto suave>Começar pela mão</Texto>
        <Pilulas valor={comeca} aoEscolher={setComeca} opcoes={[{ valor: 'D', rotulo: 'Direita' }, { valor: 'E', rotulo: 'Esquerda' }]} />
        <ControleBpm bpm={bpm} aoMudar={setBpm} />
        <EscolherSubida sobe={sobe} aoEscolher={setSobe} titulo={`Velocidade a cada ${POR_VOLTA} compassos`} />
        <Pilulas valor={ouvir} aoEscolher={setOuvir} opcoes={[{ valor: 'exemplo', rotulo: 'Ouvir o exemplo' }, { valor: 'pulso', rotulo: 'Só o pulso' }]} />
        <Botao variante="ambar" titulo={tocando ? 'Parar' : 'Começar'} onPress={() => tocar(false)} />
        <BotaoDeAquecer estado={aquecimento} tocando={tocando} ids={ids} id={id} aoComecar={() => tocar(true)} />
        {vez && <Texto forte>{vez.compasso < 0 ? 'Conte quatro e entre.' : `Agora em ${vez.bpm} BPM.`}</Texto>}
        {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
        <Texto suave>Punho solto e baqueta voltando sozinha. Se endurecer, volte a velocidade.</Texto>
      </Cartao>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tempo: { width: 18, fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave },
  toque: { flex: 1, minHeight: 52, borderRadius: raio.campo, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  esquerda: { backgroundColor: cores.cartao, borderWidth: 2, borderColor: cores.primariaClara },
  agora: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  sinal: { fontFamily: fontes.textoForte, fontSize: 12, lineHeight: 14, color: cores.primariaTexto },
  mao: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.primariaTexto },
});
