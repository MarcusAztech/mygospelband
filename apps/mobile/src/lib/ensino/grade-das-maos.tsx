import { tr } from '@/lib/idioma';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import type { ToqueDaMao } from './acompanhar-no-teclado';
import { medida } from './compasso';
import type { CompassoDaBanda } from './improviso';

export interface LinhaDaGrade { nome: string; /** Para o leitor de tela. */ rotulo: string; /** O que se vê em cada passo; nulo onde não toca. */ marca: (passo: number) => string | null }

/** Um compasso em quadradinhos, uma linha para cada mão, dedo ou o que for, com a contagem embaixo. */
export function GradeDeLinhas({ linhas, compasso, passo }: { linhas: LinhaDaGrade[]; compasso: CompassoDaBanda; passo: number | null }) {
  const { rotulos } = medida(compasso);
  return (
    <View style={estilos.grade}>
      {linhas.map(({ nome, rotulo, marca }) => (
        <View key={nome} style={estilos.linha} role="img" aria-label={`${rotulo}: ${rotulos.flatMap((r, i) => (marca(i) !== null ? [r === 'e' ? tr('"e" do {0}', rotulos[i - 1]) : tr('no {0}', r)] : [])).join(', ')}`}>
          <Text style={estilos.nome}>{nome}</Text>
          {rotulos.map((_, i) => (
            <View key={i} style={[estilos.celula, marca(i) !== null && estilos.cheia, i === passo && estilos.agora]}>
              <Text style={estilos.marca} numberOfLines={1}>{marca(i) ?? ''}</Text>
            </View>
          ))}
        </View>
      ))}
      <View style={estilos.linha} aria-hidden>
        <Text style={estilos.nome} />
        {rotulos.map((r, i) => <Text key={i} style={estilos.contagem}>{r}</Text>)}
      </View>
    </View>
  );
}

/** O toque que cai num passo da grade. Terços de tempo não são exatos: vale o passo mais perto. */
export const toqueNoPasso = <T extends { tempo: number }>(toques: T[], compasso: CompassoDaBanda, passo: number) => toques.find((t) => Math.round(t.tempo * medida(compasso).passosPorTempo) === passo);

const MAOS = [{ mao: 'D', nome: tr('Direita') }, { mao: 'E', nome: tr('Esquerda') }] as const;

/** Quando cada mão toca no compasso. Nota sozinha vai pelo nome; o acorde inteiro é uma bolinha. */
export function GradeDasMaos({ toques, compasso, passo, nomear }: { toques: ToqueDaMao[]; compasso: CompassoDaBanda; passo: number | null; nomear: (nota: number) => string }) {
  return (
    <GradeDeLinhas compasso={compasso} passo={passo} linhas={MAOS.map(({ mao, nome }) => ({
      nome, rotulo: tr('Mão {0}', nome.toLowerCase()),
      marca: (i) => { const t = toqueNoPasso(toques.filter((x) => x.mao === mao), compasso, i); return t ? (t.notas.length > 1 ? '●' : nomear(t.notas[0]!)) : null; },
    }))} />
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
