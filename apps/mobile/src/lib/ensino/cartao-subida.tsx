import type { CompassoExercicio } from '@mgb/contratos';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Redondo } from '../musicas/campos-musica';
import { pulsosDoCompasso } from '../musicas/dados';
import { LuzesDoPulso } from '../musicas/metronomo';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { limitarBpm } from './ferramentas';
import { audio, clique } from './som';
import { comecoSugerido, degrausDaSubida, duracaoDaSubida, pulsoDaSubida, pulsoNoInstante, type Subida } from './subida';

const COMPASSOS = ['2', '4', '8'] as const;
const PASSOS = ['2', '5', '10'] as const;

const tempo = (segundos: number) => (segundos < 60 ? `${Math.round(segundos)} segundos` : `${Math.floor(segundos / 60)} min ${Math.round(segundos % 60)} s`);

/** O metrônomo que começa devagar e sobe sozinho até a velocidade da música. */
export function CartaoSubida({ alvo, compasso, tocando, aoAlternar }: {
  /** Velocidade da música que a pessoa está treinando, quando ela vem de lá. */
  alvo?: number; compasso: CompassoExercicio; tocando: boolean; aoAlternar: () => void;
}) {
  const [ate, setAte] = useState(limitarBpm(alvo ?? 100));
  const [de, setDe] = useState(comecoSugerido(alvo ?? 100));
  const [compassos, setCompassos] = useState<(typeof COMPASSOS)[number]>('4');
  const [passo, setPasso] = useState<(typeof PASSOS)[number]>('5');
  /** Voltar um degrau recomeça dali: `vez` faz o clique recomeçar mesmo no mesmo degrau. */
  const [partida, setPartida] = useState({ degrau: 0, vez: 0 });
  const [n, setN] = useState(-1);
  const pulsos = pulsosDoCompasso(compasso);
  const degraus = degrausDaSubida(de, ate, Number(passo));
  const subida: Subida = { degraus: degraus.slice(partida.degrau), compassos: Number(compassos), pulsos };
  const chave = JSON.stringify(subida);

  useEffect(() => {
    if (!tocando) return;
    const ctx = audio();
    if (!ctx) return;
    const plano = JSON.parse(chave) as Subida;
    const inicio = ctx.currentTime + 0.1;
    let marcados = 0;
    const marcar = () => {
      const agora = pulsoNoInstante(plano, ctx.currentTime - inicio);
      // Aba parada em segundo plano: pula os pulsos que já passaram em vez de tocar todos juntos.
      marcados = Math.max(marcados, agora);
      for (let p = pulsoDaSubida(plano, marcados); inicio + p.em < ctx.currentTime + 0.3; p = pulsoDaSubida(plano, ++marcados)) {
        if (inicio + p.em >= ctx.currentTime) clique(inicio + p.em, p.pulso === 0);
      }
      setN(agora);
    };
    marcar();
    const relogio = setInterval(marcar, 50);
    return () => { clearInterval(relogio); setN(-1); };
  }, [tocando, chave, partida.vez]);

  const alternar = () => { setPartida((p) => ({ degrau: 0, vez: p.vez + 1 })); aoAlternar(); };
  const onde = tocando ? pulsoDaSubida(subida, Math.max(n, 0)) : null;
  const degrau = partida.degrau + (onde?.degrau ?? 0);
  const chegou = degrau === degraus.length - 1;
  const voltarUm = () => setPartida((p) => ({ degrau: Math.max(0, degrau - 1), vez: p.vez + 1 }));

  return (
    <Cartao titulo="Subir aos poucos">
      {!onde && (
        <>
          <Texto>Comece devagar, no ponto em que você acerta tudo. O metrônomo sobe sozinho até a velocidade da música.</Texto>
          <Ajuste rotulo="Começar em" valor={de} aoMudar={(v) => setDe(Math.min(limitarBpm(v), ate))} />
          <Ajuste rotulo="Chegar em" valor={ate} aoMudar={(v) => setAte(Math.max(limitarBpm(v), de))} />
          <Texto suave>Subir quantos BPM de cada vez</Texto>
          <Pilulas valor={passo} aoEscolher={setPasso} opcoes={PASSOS.map((v) => ({ valor: v, rotulo: `+${v}` }))} />
          <Texto suave>Quantos compassos em cada velocidade</Texto>
          <Pilulas valor={compassos} aoEscolher={setCompassos} opcoes={COMPASSOS.map((v) => ({ valor: v, rotulo: v }))} />
          <Texto suave>
            {degraus.length === 1 ? 'Começo e chegada são iguais: ele fica nesta velocidade.'
              : `Em ${compasso}, chega em ${ate} BPM em ${tempo(duracaoDaSubida({ ...subida, degraus }))} e continua até você parar.`}
          </Texto>
        </>
      )}
      {onde && (
        <>
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${degraus[degrau]} batidas por minuto${chegou ? ', a velocidade final' : ''}`}>
            <Text style={estilos.bpm}>{degraus[degrau]}</Text>
            <Text style={estilos.legenda}>
              {chegou ? 'Você chegou. Fique aqui até firmar.' : `Compasso ${onde.compasso} de ${compassos}. Depois, ${degraus[degrau + 1]} BPM.`}
            </Text>
          </View>
          <LuzesDoPulso pulsos={pulsos} aceso={n < 0 ? -1 : onde.pulso} />
          {degrau > 0 && <Botao secundario titulo={`Embolou? Voltar para ${degraus[degrau - 1]}`} onPress={voltarUm} />}
        </>
      )}
      <Botao secundario={!!onde} titulo={onde ? 'Parar' : 'Começar a subir'} onPress={alternar} />
    </Cartao>
  );
}

function Ajuste({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (v: number) => void }) {
  return (
    <View style={estilos.ajuste}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Redondo rotulo={`${rotulo}: diminuir 5`} texto="−5" aoTocar={() => aoMudar(valor - 5)} />
      <Text style={estilos.valor} accessibilityLabel={`${valor} batidas por minuto`}>{valor}</Text>
      <Redondo rotulo={`${rotulo}: aumentar 5`} texto="+5" aoTocar={() => aoMudar(valor + 5)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  ajuste: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  rotulo: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  valor: { minWidth: 48, textAlign: 'center', fontFamily: fontes.tituloForte, fontSize: 24, color: cores.primariaTexto },
  bpm: { fontFamily: fontes.tituloForte, fontSize: 64, color: cores.primariaTexto, textAlign: 'center' },
  legenda: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, textAlign: 'center' },
});
