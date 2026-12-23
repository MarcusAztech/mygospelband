import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import type { ToqueDaMao } from './acompanhar-no-teclado';
import { medida } from './compasso';
import type { CompassoDaBanda } from './improviso';

const MAOS = [{ mao: 'D', nome: 'Direita' }, { mao: 'E', nome: 'Esquerda' }] as const;

/** Quando cada mão toca no compasso. Nota sozinha vai pelo nome; o acorde inteiro é uma bolinha. */
export function GradeDasMaos({ toques, compasso, passo, nomear }: { toques: ToqueDaMao[]; compasso: CompassoDaBanda; passo: number | null; nomear: (nota: number) => string }) {
  const m = medida(compasso);
  const noPasso = (mao: 'E' | 'D', i: number) => toques.find((t) => t.mao === mao && Math.round(t.tempo * m.passosPorTempo) === i);
  return (
    <View style={estilos.grade}>
      {MAOS.map(({ mao, nome }) => (
        <View key={mao} style={estilos.linha} role="img" aria-label={`Mão ${nome.toLowerCase()}: ${m.rotulos.flatMap((r, i) => (noPasso(mao, i) ? [r === 'e' ? `"e" do ${m.rotulos[i - 1]}` : `no ${r}`] : [])).join(', ')}`}>
          <Text style={estilos.nome}>{nome}</Text>
          {m.rotulos.map((_, i) => {
            const t = noPasso(mao, i);
            return (
              <View key={i} style={[estilos.celula, t && estilos.cheia, i === passo && estilos.agora]}>
                <Text style={estilos.marca} numberOfLines={1}>{t ? (t.notas.length > 1 ? '●' : nomear(t.notas[0]!)) : ''}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={estilos.linha} aria-hidden>
        <Text style={estilos.nome} />
        {m.rotulos.map((r, i) => <Text key={i} style={estilos.contagem}>{r}</Text>)}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  grade: { gap: 4 },
  linha: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  nome: { width: 56, fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  celula: { flex: 1, height: 36, borderRadius: 8, borderWidth: 2, borderColor: 'transparent', backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center' },
  cheia: { backgroundColor: cores.primariaClara },
  agora: { borderColor: cores.primaria },
  marca: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.primariaTexto },
  contagem: { flex: 1, textAlign: 'center', fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
});
