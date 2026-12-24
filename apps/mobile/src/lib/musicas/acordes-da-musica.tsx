import { tr } from '@/lib/idioma';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as TextoSvg } from 'react-native-svg';
import { Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { useCanhoto } from '../ensino/canhoto';
import { formaNoViolao, lerAcorde, type Forma } from './acorde';
import { LETRA_DO_DEDO, O_QUE_E_O_NUMERO, pecasDoAcorde, RAIO_DO_DEDO } from './desenho-acorde';

/** Os acordes que a música pede, desenhados para o violão. Tocar num deles abre o acorde grande, com o teclado. */
export function AcordesDaMusica({ acordes, aoAbrir }: { acordes: string[]; aoAbrir: (acorde: string) => void }) {
  return (
    <View style={{ gap: espaco.p, marginVertical: espaco.p }}>
      <View style={estilos.fila}>
        {acordes.map((nome) => {
          const lido = lerAcorde(nome);
          const forma = lido && formaNoViolao(lido);
          return (
            <Pressable key={nome} accessibilityRole="button" accessibilityLabel={tr('Ver o acorde {0}', nome)} style={estilos.acorde} onPress={() => aoAbrir(nome)}>
              <Text style={estilos.nome}>{nome}</Text>
              {forma ? <Desenho forma={forma} /> : <Texto suave>{tr('Sem desenho')}</Texto>}
            </Pressable>
          );
        })}
      </View>
      <Texto suave>{tr('Desenhos para o violão. {0} Toque num acorde para ver grande ou no teclado.', O_QUE_E_O_NUMERO)}</Texto>
    </View>
  );
}

export function Desenho({ forma }: { forma: Forma }) {
  const p = pecasDoAcorde(forma, useCanhoto());
  return (
    <Svg width={p.largura} height={p.altura} viewBox={`0 0 ${p.largura} ${p.altura}`}>
      {p.linhas.map((d) => <Path key={d} d={d} stroke={cores.textoSuave} strokeWidth={1} />)}
      {p.pestana && <Path d={p.pestana} stroke={cores.texto} strokeWidth={3} />}
      {p.abafadas.map((d) => <Path key={d} d={d} stroke={cores.texto} strokeWidth={1} />)}
      {p.soltas.map((c) => <Circle key={c.x} cx={c.x} cy={c.y} r={3} fill="none" stroke={cores.texto} strokeWidth={1} />)}
      {p.barra && <Path d={p.barra} stroke={cores.texto} strokeWidth={2 * RAIO_DO_DEDO} strokeLinecap="round" />}
      {p.dedos.map((c) => <Circle key={c.x} cx={c.x} cy={c.y} r={RAIO_DO_DEDO} fill={cores.texto} />)}
      {p.dedos.map((c) => c.dedo && <TextoSvg key={c.x} x={c.x} y={c.y + LETRA_DO_DEDO * 0.36} fontSize={LETRA_DO_DEDO} fontWeight="bold" textAnchor="middle" fill={cores.primariaFundo}>{c.dedo}</TextoSvg>)}
      {p.casa && <TextoSvg x={p.casa.x} y={p.casa.y} fontSize={9} textAnchor="end" fill={cores.texto}>{p.casa.numero}</TextoSvg>}
    </Svg>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  acorde: { minWidth: 88, alignItems: 'center', gap: 2, paddingVertical: espaco.p, paddingHorizontal: 5, borderRadius: 14, backgroundColor: cores.primariaFundo },
  nome: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
});
