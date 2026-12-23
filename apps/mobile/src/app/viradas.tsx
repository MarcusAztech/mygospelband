import { CompassoBatida } from '@mgb/contratos';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { andamentoDaBatida, exercicioDaBatida, ultimoCompasso } from '@/lib/ensino/batidas';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { Grade } from '@/lib/ensino/exercicios-golpes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { tocarBatida } from '@/lib/ensino/tocar-batida';
import { TocarJunto } from '@/lib/ensino/tocar-junto';
import { batidaDaVirada, sonsParaOuvir, type TamanhoDaVirada, TAMANHOS, tamanhosDe, type Virada, VIRADAS, viradasDe } from '@/lib/ensino/viradas';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const COMPASSOS = CompassoBatida.options.map((c) => ({ valor: c, rotulo: c }));

/** Viradas da bateria: escolher pelo tamanho, ouvir com a levada em volta e tocar junto. Não pede login nem internet. */
export default function TelaViradas() {
  const vindo = useLocalSearchParams<{ compasso?: string; tamanho?: string; bpm?: string }>();
  const [compasso, setCompasso] = useState<CompassoBatida>(CompassoBatida.safeParse(vindo.compasso).data ?? '4/4');
  const [tamanho, setTamanho] = useState<TamanhoDaVirada>(tamanhosDe('4/4').find((t) => t === vindo.tamanho) ?? 'curta');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 70));
  const [junto, setJunto] = useState<string | null>(null);
  const [tocando, setTocando] = useState<string | null>(null);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);

  const calar = () => { parar.current?.(); parar.current = null; setTocando(null); };
  const ouvir = (v: Virada) => {
    calar();
    parar.current = tocarBatida(sonsParaOuvir(v, andamentoDaBatida(v, bpm)), calar);
    setSemSom(!parar.current);
    if (parar.current) setTocando(v.id);
  };
  const escolhida = VIRADAS.find((v) => v.id === junto);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Viradas da bateria', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {escolhida ? (
        <TocarJunto key={escolhida.id} batida={batidaDaVirada(escolhida)} instrumento="bateria" bpm={andamentoDaBatida(escolhida, bpm)} outra="Escolher outra virada" aoVoltar={() => setJunto(null)} />
      ) : (
        <>
          <Cartao titulo="Quanto espaço a música deixa?">
            <Texto>A virada liga uma parte à outra. Quanto mais a música muda, maior ela pode ser. Na dúvida, escolha a curta. Depois dela, prato e bumbo no 1.</Texto>
            <Pilulas valor={tamanho} aoEscolher={(t) => { calar(); setTamanho(t); }} opcoes={tamanhosDe(compasso).map((t) => ({ valor: t, rotulo: TAMANHOS[t] }))} />
            <Texto suave>Compasso da música</Texto>
            <Pilulas valor={compasso} aoEscolher={(c) => { calar(); setCompasso(c); }} opcoes={COMPASSOS} />
            <ControleBpm bpm={bpm} aoMudar={(n) => { calar(); setBpm(n); }} />
          </Cartao>
          {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
          {viradasDe(compasso, tamanho).map((v) => <CartaoVirada key={v.id} virada={v} bpm={bpm} tocando={tocando === v.id}
            aoOuvir={() => (tocando === v.id ? calar() : ouvir(v))} aoTocar={() => { calar(); setJunto(v.id); }} />)}
          <Texto suave>Tem tons na bateria? Espalhe os mesmos toques por eles, do mais agudo para o mais grave.</Texto>
        </>
      )}
    </Tela>
  );
}

function CartaoVirada({ virada, bpm, tocando, aoOuvir, aoTocar }: { virada: Virada; bpm: number; tocando: boolean; aoOuvir: () => void; aoTocar: () => void }) {
  const batida = batidaDaVirada(virada);
  const agora = andamentoDaBatida(virada, bpm);
  return (
    <Cartao titulo={virada.nome}>
      <Texto>{virada.quando}</Texto>
      <Grade ex={exercicioDaBatida(batida, agora)} compasso={ultimoCompasso(batida)} passo={null} />
      <Texto suave>{`Funciona de ${virada.bpmDe} a ${virada.bpmAte} BPM.${agora === bpm ? '' : ` Aqui ela toca em ${agora}.`}`}</Texto>
      <Fila>
        <Acao titulo={tocando ? 'Parar' : 'Ouvir'} rotulo={`${tocando ? 'Parar' : 'Ouvir'}: ${virada.nome}`} aoTocar={aoOuvir} />
        <Acao titulo="Tocar junto" rotulo={`Tocar junto: ${virada.nome}`} aoTocar={aoTocar} />
      </Fila>
    </Cartao>
  );
}
