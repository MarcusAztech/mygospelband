import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { juntar } from '../prontidao-dados';
import { cores, espaco, fontes } from '../tema';
import { nomeDoCompasso, temDividido } from './compassos-escritos';
import { type AcordesDaParte, acordesPorParte, ferramentaDoInstrumento, type MusicaInteira } from './acordes-da-musica';

type Ferramenta = NonNullable<ReturnType<typeof ferramentaDoInstrumento>>;

/** Cada parte da música, com os acordes dela, abre a ferramenta do instrumento já preenchida. Some quando a cifra não ajuda. */
export function AcordesDaMusica({ musica, instrumento }: { musica: MusicaInteira; instrumento: InstrumentoEnsino }) {
  const partes = useMemo(() => acordesPorParte(musica), [musica]);
  const ferramenta = ferramentaDoInstrumento(instrumento);
  if (!ferramenta || !partes.length) return null;
  return (
    <Cartao titulo={ferramenta.titulo}>
      <Texto suave>{tr('{0} O app não sabe em que compasso cada acorde cai, então confira de ouvido.', ferramenta.explica)}</Texto>
      <PartesNaFerramenta partes={partes} ferramenta={ferramenta} andamento={musica} />
    </Cartao>
  );
}

export function PartesNaFerramenta({ partes, ferramenta, andamento }: { partes: AcordesDaParte[]; ferramenta: Ferramenta; andamento: Parameters<Ferramenta['rota']>[1] }) {
  const router = useRouter();
  return partes.map(({ partes: nomes, acordes }) => {
    // O mesmo acorde por dois compassos aparece uma vez só.
    const escritos = acordes.filter((a, i) => a !== acordes[i - 1]).map(nomeDoCompasso).join(temDividido(acordes) ? ' | ' : '  ');
    return (
      <Pressable key={nomes[0]} accessibilityRole="link" accessibilityLabel={`${ferramenta.titulo}: ${juntar(nomes)}`} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
        onPress={() => router.push(ferramenta.rota(acordes, andamento))}>
        <View style={{ flex: 1 }}>
          <Texto forte>{juntar(nomes)}</Texto>
          <Texto>{escritos}</Texto>
        </View>
        <Text style={estilos.seta}>›</Text>
      </Pressable>
    );
  });
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56, borderTopWidth: 1, borderTopColor: cores.campoBorda, paddingVertical: espaco.p },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
});
