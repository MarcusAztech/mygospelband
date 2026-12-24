import { tr } from '@/lib/idioma';
import type { MembroDoMinisterio, ParteMapa } from '@mgb/contratos';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Palco } from '../ministerio/palco';
import { cores, espaco, fontes } from '../tema';
import { FeixesDeLuz } from './feixes-luz';
import { cenaDaParte, LUZ_GERAL, resumoCena } from './luz';

/** Prévia da luz da música: o palco do ministério com a cena de cada parte, passando com um toque. */
export function PreviaLuz({ mapa, bpm, membros = [] }: { mapa: ParteMapa[]; bpm: number | null; membros?: MembroDoMinisterio[] }) {
  const [passo, setPasso] = useState(0);
  const [geral, setGeral] = useState(false);
  if (mapa.length === 0) return null;
  // O mapa pode encolher enquanto a prévia está aberta.
  const n = Math.min(passo, mapa.length - 1);
  const parte = mapa[n]!;
  const cena = geral ? LUZ_GERAL : cenaDaParte(parte, bpm);
  const ir = (k: number) => { setGeral(false); setPasso(k); };

  return (
    <View style={{ gap: espaco.p }}>
      <Palco membros={membros} cor={cores.primaria} luzes={<FeixesDeLuz cena={cena} bpm={bpm} />} />
      <Text style={estilos.parte} accessibilityLiveRegion="polite">{geral ? tr('Luz geral') : tr('{0} de {1}: {2}', n + 1, mapa.length, parte.parte)}</Text>
      <Texto suave>{`${resumoCena(cena)}${geral || parte.cena ? '' : tr(' (sugestão)')}`}</Texto>
      <View style={estilos.fila}>
        <View style={{ flex: 1 }}><Botao secundario titulo={tr('Anterior')} desabilitado={n === 0} onPress={() => ir(n - 1)} /></View>
        <View style={{ flex: 1 }}><Botao titulo={n === mapa.length - 1 ? tr('Do começo') : tr('Próxima')} onPress={() => ir(n === mapa.length - 1 ? 0 : n + 1)} /></View>
      </View>
      <Botao secundario titulo={geral ? tr('Voltar para a cena') : tr('Luz geral')} onPress={() => setGeral((g) => !g)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  parte: { fontFamily: fontes.titulo, fontSize: 17, color: cores.texto },
  fila: { flexDirection: 'row', gap: espaco.p },
});
