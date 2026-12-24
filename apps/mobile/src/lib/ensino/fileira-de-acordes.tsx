import { tr } from '@/lib/idioma';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { Texto } from '../componentes';
import type { Forma } from '../musicas/acorde';
import { Desenho } from '../musicas/acordes-da-musica';
import { O_QUE_E_O_NUMERO } from '../musicas/desenho-acorde';
import { cores, espaco, fontes, raio } from '../tema';

/** Os acordes da sequência desenhados na ordem, com o da vez marcado. */
export function FileiraDeAcordes({ acordes, atual, aoEscolher }: { acordes: { nome: string; forma: Forma | null }[]; atual: number; aoEscolher: (qual: number) => void }) {
  return (
    <>
      <View style={estilos.fila}>
        {acordes.map(({ nome, forma }, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={tr('{0}º acorde, {1}', i + 1, nome)} {...pressionado(i === atual)} style={[estilos.acorde, i === atual && estilos.agora]} onPress={() => aoEscolher(i)}>
            <Text style={estilos.nome}>{nome}</Text>
            {forma ? <Desenho forma={forma} /> : <Texto suave>{tr('Sem desenho')}</Texto>}
          </Pressable>
        ))}
      </View>
      <Texto suave>{O_QUE_E_O_NUMERO}</Texto>
    </>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  acorde: { minWidth: 88, alignItems: 'center', gap: 2, paddingVertical: espaco.p, paddingHorizontal: 5, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.primariaFundo, backgroundColor: cores.primariaFundo },
  agora: { borderColor: cores.primaria },
  nome: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
});
