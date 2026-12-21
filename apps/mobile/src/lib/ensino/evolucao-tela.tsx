import type { InstrumentoEnsino, TreinoFeito } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { evolucao } from './evolucao';

const ALTURA = 72;

/** As últimas notas da pessoa nesta música. Não aparece enquanto não há treino guardado. */
export function Evolucao({ feitos, instrumento, inteira }: { feitos: TreinoFeito[] | undefined; instrumento: InstrumentoEnsino; inteira: boolean }) {
  const e = evolucao(feitos ?? [], instrumento, inteira);
  if (!e) return null;
  return (
    <Cartao titulo={inteira ? 'Sua evolução na música inteira' : 'Sua evolução nos exercícios'}>
      {e.notas.length > 1 && (
        <View style={estilos.barras} accessible accessibilityLabel={`Últimas notas: ${e.notas.join(', ')}`}>
          {e.notas.map((nota, i) => (
            <View key={i} style={estilos.coluna}>
              <Text style={estilos.nota}>{nota}</Text>
              <View style={[estilos.barra, { height: Math.max(4, (nota / 100) * ALTURA) }, i === e.notas.length - 1 && estilos.ultima]} />
            </View>
          ))}
        </View>
      )}
      <Texto>{e.frase}</Texto>
      {e.parteFraca && <Texto>{`Nas últimas passadas, a parte que mais pediu atenção foi ${e.parteFraca}.`}</Texto>}
      <Texto suave>Só você vê estas notas.</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: espaco.p, height: ALTURA + 22 },
  coluna: { flex: 1, maxWidth: 40, alignItems: 'center', gap: 2 },
  barra: { width: '100%', borderRadius: 6, backgroundColor: cores.primariaClara },
  ultima: { backgroundColor: cores.primaria },
  nota: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
});
