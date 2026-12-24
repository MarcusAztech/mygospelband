import { tr } from '@/lib/idioma';
import { pulsosDoCompasso, textoMudaTom, type Andamento, type Lugar, type ParteAndamento } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes } from '../tema';

export const rotuloDaParte = (p: ParteAndamento) => (p.vez ? `${p.nome} ${p.vez}/${p.de}` : p.nome);

const depoisDe = (a: Andamento, l: Extract<Lugar, { fase: 'tocando' }>) => {
  if (a.segurar) return tr('Segurando esta parte');
  if (l.compassos === null) return tr('Até alguém mandar seguir');
  const p = a.partes[l.depois];
  if (!p) return tr('Depois acaba');
  return tr('Depois: {0}{1}', rotuloDaParte(p), p.mudaTom ? `, ${textoMudaTom(p.mudaTom)}` : '');
};

/** Parte, compasso, tempos acesos e o que vem depois. `pequeno`: faixa fina, para caber junto da cifra. */
export function PainelDaBanda({ andamento: a, lugar: l, pequeno }: { andamento: Andamento; lugar: Lugar; pequeno?: boolean }) {
  if (l.fase === 'fim') return null;
  const parte = a.partes[l.parte]!;
  const conta = l.fase === 'contagem' ? tr('Prepare') : l.compassos === null ? tr('Compasso {0}', l.compasso + 1) : tr('Compasso {0} de {1}', l.compasso + 1, l.compassos);
  const nota = parte.observacao;
  const pulsos = (
    <View style={estilos.pulsos}>
      {Array.from({ length: pulsosDoCompasso(a.compasso) }, (_, i) => {
        const aceso = i === l.pulso;
        return (
          <View key={i} style={[estilos.pulso, pequeno && estilos.pulsoPequeno, aceso && { backgroundColor: i === 0 ? cores.primaria : cores.ambar, borderColor: cores.texto }]}>
            <Text style={[estilos.numero, pequeno && { fontSize: 11 }, aceso && { color: i === 0 ? cores.sobrePrimaria : '#17162B' /* âmbar é claro nos dois temas */ }]}>{i + 1}</Text>
          </View>
        );
      })}
    </View>
  );
  const depois = l.fase === 'contagem' ? tr('Começa em {0}', l.faltam) : depoisDe(a, l);
  if (pequeno) {
    return (
      <View style={estilos.faixa}>
        <View style={{ flex: 1, minWidth: 150 }}>
          <Text style={estilos.partePequena} numberOfLines={1}>{rotuloDaParte(parte)}</Text>
          <Text style={estilos.suave} numberOfLines={2}>{`${conta} · ${depois}`}</Text>
          {nota && <Text style={estilos.suave} numberOfLines={2}>{nota}</Text>}
        </View>
        {pulsos}
      </View>
    );
  }
  return (
    <View style={estilos.grande}>
      <Text style={estilos.legenda}>{conta}</Text>
      <Text style={estilos.parte}>{rotuloDaParte(parte)}</Text>
      {nota && <Text style={estilos.legenda}>{nota}</Text>}
      {pulsos}
      <Text style={estilos.legenda}>{depois}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  grande: { alignItems: 'center', gap: espaco.p, paddingVertical: espaco.p },
  parte: { fontFamily: fontes.tituloForte, fontSize: 40, lineHeight: 48, color: cores.primariaTexto, textAlign: 'center' },
  legenda: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.textoSuave, textAlign: 'center' },
  faixa: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  partePequena: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
  suave: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  pulsos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  pulso: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  pulsoPequeno: { width: 26, height: 26, borderRadius: 13 },
  numero: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.textoSuave },
});
