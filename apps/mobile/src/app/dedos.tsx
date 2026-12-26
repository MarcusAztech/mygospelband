import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, useVoltas } from '@/lib/ensino/acompanhamento';
import { nomeNota } from '@/lib/ensino/avaliacao';
import { GuiaDoAquecimento } from '@/lib/ensino/aquecimento-do-treino';
import { Braco, casasPara } from '@/lib/ensino/braco';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { DE_CORDA, DE_TECLA, type Maos, notasNasCordas, notasNasTeclas, PASSOS_POR_TEMPO, sonsDosDedos } from '@/lib/ensino/exercicios-de-dedo';
import type { Mao } from '@/lib/ensino/rudimentos';
import { audio, tocarNota } from '@/lib/ensino/som';
import { Tecladinho } from '@/lib/ensino/tecladinho';
import { BotaoDeAquecer, useAquecimento } from '@/lib/ensino/usar-aquecimento';
import { Instrumento3D } from '@/lib/ensino/em-3d/instrumento-3d';
import { maoNotaPorNota } from '@/lib/ensino/em-3d/nota-por-nota';
import { casaDoIndicador, poseDasNotas } from '@/lib/ensino/em-3d/pose';
import { Teclado3D } from '@/lib/ensino/em-3d/teclado-3d';
import { VerPartitura } from '@/lib/ensino/ver-partitura';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const CLIQUES = 4;
/** No teclado a volta é curta: subir em todas não daria tempo de firmar. */
const VOLTAS_NO_TECLADO = 4;
const INSTRUMENTOS = [{ valor: 'violao', rotulo: tr('Violão') }, { valor: 'guitarra', rotulo: tr('Guitarra') }, { valor: 'baixo', rotulo: tr('Baixo') }, { valor: 'teclado', rotulo: tr('Teclado') }] as const;
type Instrumento = (typeof INSTRUMENTOS)[number]['valor'];
const CASAS = ['1', '3', '5', '7'];
const NOME_DA_MAO: Record<Mao, string> = { D: tr('Direita'), E: tr('Esquerda') };

/** Exercícios de dedo, com exemplo e velocidade que sobe. Não pede login, instrumento ligado nem internet. */
export default function TelaDedos() {
  const pedido = useLocalSearchParams<{ instrumento?: string; exercicio?: string; mao?: string; treino?: string }>();
  const noTreino = pedido.treino === '1';
  const [instrumento, setInstrumento] = useState<Instrumento>(INSTRUMENTOS.find((i) => i.valor === pedido.instrumento)?.valor ?? 'violao');
  const noTeclado = instrumento === 'teclado';
  const [id, setId] = useState(pedido.exercicio ?? '');
  const [casa, setCasa] = useState('5');
  const [maos, setMaos] = useState<Maos>(pedido.mao === 'E' ? 'E' : 'D');
  const [ouvir, setOuvir] = useState<'exemplo' | 'pulso'>('exemplo');
  const [bpm, setBpm] = useState(60);
  const [sobe, setSobe] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  // Trocar de instrumento pode deixar um exercício que o outro não tem.
  const deCorda = DE_CORDA.find((e) => e.id === id) ?? DE_CORDA[0]!;
  const deTecla = DE_TECLA.find((e) => e.id === id) ?? DE_TECLA[0]!;
  const exercicio = noTeclado ? deTecla : deCorda;
  const afinacao = instrumento === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const nasCordas = useMemo(() => notasNasCordas(deCorda, afinacao, Number(casa)), [deCorda, afinacao, casa]);
  const nasTeclas = useMemo(() => notasNasTeclas(deTecla, maos), [deTecla, maos]);
  const passos = noTeclado ? nasTeclas : nasCordas;
  const sons = useCallback((_: number, agora: number) => sonsDosDedos(passos, agora, ouvir === 'exemplo'), [passos, ouvir]);
  const porVolta = noTeclado ? VOLTAS_NO_TECLADO : 1;
  const vez = useVoltas({ bpm, sobe, porVolta, tempos: passos.length / PASSOS_POR_TEMPO }, CLIQUES, tocando, sons, passos.length);
  const ids = (noTeclado ? DE_TECLA : DE_CORDA).map((e) => e.id);
  const [aquecimento, setAquecimento] = useAquecimento({ ids, id: exercicio.id, vez, tempos: passos.length / PASSOS_POR_TEMPO, bpm, trocar: setId, parar: () => setTocando(false) });
  const agora = vez && vez.compasso >= 0 ? vez.passo : null;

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
      <Stack.Screen options={{ headerShown: true, title: noTreino ? tr('Aquecimento') : tr('Exercícios de dedo'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {noTreino && <GuiaDoAquecimento maos={maos} tocando={tocando} aoTrocar={setMaos} />}
      {!noTreino && <Cartao titulo={tr('Qual exercício?')}>
        <Texto>{tr('Poucos minutos antes de tocar soltam os dedos. Aqui não tem nota: ouça se todas as notas soam limpas e iguais.')}</Texto>
        <Pilulas valor={instrumento} aoEscolher={setInstrumento} opcoes={[...INSTRUMENTOS]} />
        <Pilulas valor={exercicio.id} aoEscolher={setId} opcoes={(noTeclado ? DE_TECLA : DE_CORDA).map((e) => ({ valor: e.id, rotulo: e.nome }))} />
      </Cartao>}
      <Cartao titulo={exercicio.nome}>
        <Texto>{exercicio.explica}</Texto>
        {noTeclado ? <NasTeclas passos={nasTeclas} agora={agora} /> : <NasCordas instrumento={instrumento} passos={nasCordas} afinacao={afinacao} agora={agora} />}
        {noTeclado ? (
          <>
            <Texto suave>{tr('O 1 é o polegar e o 5 é o mindinho (mínimo), nas duas mãos.')}</Texto>
            <Pilulas valor={maos} aoEscolher={setMaos} opcoes={[{ valor: 'D', rotulo: tr('Mão direita') }, { valor: 'E', rotulo: tr('Mão esquerda') }, { valor: 'DE', rotulo: tr('As duas') }]} />
            {maos === 'DE' && <Texto suave>{tr('O mesmo dedo toca nas duas mãos, e elas andam em sentidos opostos.')}</Texto>}
          </>
        ) : (
          <>
            <Texto suave>{tr('O 1 é o indicador e o 4 é o mindinho (mínimo). O polegar fica atrás do braço.')}</Texto>
            <Texto suave>{tr('Casa do dedo 1')}</Texto>
            <Pilulas valor={casa} aoEscolher={setCasa} opcoes={CASAS.map((c) => ({ valor: c, rotulo: tr('{0}ª', c) }))} />
            <Texto suave>{tr('Quanto mais perto da 1ª casa, mais os dedos precisam abrir.')}</Texto>
          </>
        )}
        <ControleBpm bpm={bpm} aoMudar={setBpm} />
        <EscolherSubida sobe={sobe} aoEscolher={setSobe} titulo={noTeclado ? tr('Velocidade a cada {0} voltas', porVolta) : tr('Velocidade a cada volta do exercício')} />
        <Pilulas valor={ouvir} aoEscolher={setOuvir} opcoes={[{ valor: 'exemplo', rotulo: tr('Ouvir o exemplo') }, { valor: 'pulso', rotulo: tr('Só o pulso') }]} />
        <Botao variante="ambar" titulo={tocando ? tr('Parar') : tr('Começar')} onPress={() => tocar(false)} />
        {!noTreino && <BotaoDeAquecer estado={aquecimento} tocando={tocando} ids={ids} id={exercicio.id} aoComecar={() => tocar(true)} />}
        {vez && <Texto forte>{vez.compasso < 0 ? tr('Conte quatro e entre: duas notas por tempo.') : tr('Agora em {0} BPM.', vez.bpm)}</Texto>}
        {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
        <Texto suave>{tr('Mão solta. Se cansar ou endurecer, diminua a velocidade; se doer, pare.')}</Texto>
      </Cartao>
    </Tela>
  );
}

/** Parado, mostra onde os dedos ficam; tocando, só a nota da vez. */
function NasCordas({ instrumento, passos, afinacao, agora }: { instrumento: 'violao' | 'guitarra' | 'baixo'; passos: ReturnType<typeof notasNasCordas>; afinacao: number[]; agora: number | null }) {
  const todas = passos.flatMap((p) => p.notas);
  // Em quatro casas seguidas nenhuma nota se repete, então a nota basta para saber o dedo.
  const dedo = new Map(todas.map((n) => [n.nota, String(n.dedo)]));
  return (
    <>
      <Instrumento3D instrumento={instrumento} afinacao={afinacao} soou={agora} outraMao={maoNotaPorNota(instrumento, passos.map((p) => p.notas[0]!), agora)} aoTocar={(nota) => tocarNota(nota)}
        pose={poseDasNotas(passos[agora ?? 0]!.notas, casaDoIndicador(todas, todas.map((n) => n.dedo)))}>
        <Braco afinacao={afinacao} casas={casasPara(todas)} alvo={agora === null ? todas : passos[agora]!.notas} acertadas={[]} errada={null}
          aoTocar={(nota) => tocarNota(nota)} escrito={(nota) => dedo.get(nota) ?? nomeNota(nota)} acesa={(nota) => `dedo ${dedo.get(nota)}`} />
      </Instrumento3D>
      <VirarBraco />
    </>
  );
}

function NasTeclas({ passos, agora }: { passos: ReturnType<typeof notasNasTeclas>; agora: number | null }) {
  const todas = passos.flatMap((p) => p.notas);
  const maos = [...new Set(todas.map((n) => n.mao))];
  return (
    <>
      <Teclado3D notas={todas.map((n) => n.nota)} nome={nomeNota} aoTocar={(nota) => { tocarNota(nota); }} pose={{
        apertadas: agora === null ? [] : passos[agora]!.notas.map((n) => n.nota),
        maos: maos.map((mao) => ({ mao: mao === 'D' ? 'direita' : 'esquerda', dedos: Object.fromEntries(todas.filter((n) => n.mao === mao).map((n) => [n.dedo, n.nota])) })),
      }}>
        <Tecladinho notas={todas.map((n) => n.nota)} alvo={(agora === null ? todas : passos[agora]!.notas).map((n) => n.nota)} acertadas={[]} errada={null}
          aoTocar={(nota) => tocarNota(nota)} aoSoltar={() => {}} acesa={tr('deste exercício')} />
      </Teclado3D>
      {maos.length === 1 && <VerPartitura notas={passos.map((p) => p.notas[0]!.nota)} vez={agora ?? undefined} />}
      {maos.map((mao) => {
        const notas = passos.map((p) => p.notas.find((n) => n.mao === mao)!);
        return (
          <View key={mao} style={{ gap: espaco.pp }} role="img" aria-label={`${NOME_DA_MAO[mao]}: ${notas.map((n) => `${nomeNota(n.nota)} dedo ${n.dedo}`).join(', ')}`}>
            <Text style={estilos.nota}>{NOME_DA_MAO[mao]}</Text>
            <View style={estilos.linha}>
              {notas.map((n, i) => (
                <View key={i} style={[estilos.toque, i === agora && estilos.agora]}>
                  <Text style={[estilos.dedo, i === agora && { color: cores.sobrePrimaria }]}>{n.dedo}</Text>
                  <Text style={[estilos.nota, i === agora && { color: cores.sobrePrimaria }]}>{nomeNota(n.nota)}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: 4 },
  toque: { flex: 1, minHeight: 52, borderRadius: raio.campo, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  agora: { backgroundColor: cores.primaria },
  dedo: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
});
