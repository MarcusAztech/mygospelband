import { tr } from '@/lib/idioma';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Redondo } from '../musicas/campos-musica';
import { cores, espaco, fontes } from '../tema';
import { batidasDosToques, limitarBpm } from './ferramentas';

/** Os botões de mais e menos com o andamento no meio. */
export function ControleBpm({ bpm, aoMudar }: { bpm: number; aoMudar: (bpm: number) => void }) {
  const mudar = (quanto: number) => aoMudar(limitarBpm(bpm + quanto));
  return (
    <View style={estilos.andamento}>
      <Redondo rotulo={tr('Diminuir 5')} texto="−5" aoTocar={() => mudar(-5)} />
      <Redondo rotulo={tr('Diminuir 1')} texto="−" aoTocar={() => mudar(-1)} />
      <View style={estilos.bpm} accessible accessibilityLabel={tr('{0} batidas por minuto', bpm)} accessibilityLiveRegion="polite">
        <Text style={estilos.numeroBpm}>{bpm}</Text>
        <Text style={estilos.numero}>{tr('BPM')}</Text>
      </View>
      <Redondo rotulo={tr('Aumentar 1')} texto="+" aoTocar={() => mudar(1)} />
      <Redondo rotulo={tr('Aumentar 5')} texto="+5" aoTocar={() => mudar(5)} />
    </View>
  );
}

/** Acha o andamento pelos toques no botão, junto com a música. */
export function BaterAndamento({ aoMudar }: { aoMudar: (bpm: number) => void }) {
  const toques = useRef<number[]>([]);
  const bater = () => {
    toques.current = [...toques.current, performance.now()].slice(-16);
    const achado = batidasDosToques(toques.current);
    if (achado) aoMudar(achado);
  };
  return (
    <>
      <Botao secundario titulo={tr('Bater o andamento aqui')} onPress={bater} />
      <Texto suave>{tr('Não sabe o andamento? Bata no botão junto com a música, umas quatro vezes.')}</Texto>
    </>
  );
}

const estilos = StyleSheet.create({
  numero: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  andamento: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espaco.p },
  bpm: { minWidth: 84, alignItems: 'center' },
  numeroBpm: { fontFamily: fontes.tituloForte, fontSize: 40, color: cores.primariaTexto },
});
