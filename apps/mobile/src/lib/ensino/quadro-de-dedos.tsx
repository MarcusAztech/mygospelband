import { tr } from '@/lib/idioma';
import type { EscalaDoTom } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { cores, fontes, raio } from '../tema';
import { dedosDaEscala } from './dedos';

/** Embaixo do teclado: que dedo vai em cada nota da escala completa, nas duas mãos. */
export function QuadroDeDedos({ tom, notas }: { tom: string; notas: EscalaDoTom['notas'] }) {
  const { direita, esquerda } = dedosDaEscala(notas[0]!.classe, tom.endsWith('m'));
  const nomes = [...notas, notas[0]!].map((n) => n.nome);
  const mao = (rotulo: string, dedos: number[]) => (
    <View style={estilos.mao} role="img" aria-label={`${rotulo}: ${dedos.map((d, i) => `${nomes[i]} dedo ${d}`).join(', ')}`}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <View style={estilos.linha}>
        {dedos.map((d, i) => (
          <View key={i} style={estilos.coluna}>
            <View style={[estilos.dedo, d === 1 && { backgroundColor: cores.primaria }]}>
              <Text style={[estilos.numero, d === 1 && { color: cores.sobrePrimaria }]}>{d}</Text>
            </View>
            <Text style={estilos.nota}>{nomes[i]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  return (
    <>
      <Texto forte>{tr('Que dedo usar')}</Texto>
      {mao(tr('Mão direita'), direita)}
      {mao(tr('Mão esquerda'), esquerda)}
      <Texto suave>{tr('O 1 é o polegar e o 5 é o mindinho. Para descer, faça o mesmo caminho de volta.')}</Texto>
    </>
  );
}

const estilos = StyleSheet.create({
  mao: { gap: 4 },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave },
  linha: { flexDirection: 'row', gap: 3 },
  coluna: { flex: 1, alignItems: 'center', gap: 2 },
  dedo: { alignSelf: 'stretch', minHeight: 34, borderRadius: raio.campo, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  numero: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
  nota: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
});
