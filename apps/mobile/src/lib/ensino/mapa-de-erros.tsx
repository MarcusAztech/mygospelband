import { tr } from '@/lib/idioma';
import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes } from '../tema';
import { contagem, type EstadoPonto, type Grupo, resumoDoMapa, temErro } from './mapa';

/** O sinal diz o mesmo que a cor, para quem não distingue as cores. */
const SINAL: Record<EstadoPonto, string> = { certo: '✓', cedo: '←', tarde: '→', faltou: '○', errado: '✕', acima: '↑', abaixo: '↓' };
/** Mapa muito comprido vira uma parede de quadradinhos: mostra o começo e diz quantos ficaram de fora. */
const LIMITE = 32;

/** Onde a pessoa adiantou, atrasou ou errou. Some quando saiu tudo certo. */
export function MapaDeErros({ grupos }: { grupos: Grupo[] }) {
  if (!temErro(grupos)) return null;
  return (
    <View style={estilos.caixa} accessible accessibilityLabel={tr('Mapa de erros: {0}', resumoDoMapa(grupos))}>
      <Text style={estilos.titulo}>{tr('Onde treinar')}</Text>
      {grupos.filter((g) => temErro([g])).map((g, k) => (
        <View key={k} style={{ gap: 4 }}>
          {!!g.titulo && <Text style={estilos.grupo}>{g.titulo}</Text>}
          <View style={estilos.linha}>
            {g.pontos.slice(0, LIMITE).map((p, i) => (
              <View key={i} style={[estilos.ponto, p.estado !== 'certo' && estilos.comErro]}>
                <Text style={[estilos.rotulo, p.estado !== 'certo' && { color: cores.alerta }]}>{`${p.rotulo} ${SINAL[p.estado]}`}</Text>
                {!!p.detalhe && <Text style={estilos.detalhe}>{p.detalhe}</Text>}
              </View>
            ))}
          </View>
          {g.pontos.length > LIMITE && <Text style={estilos.legenda}>{tr('E mais {0}.', g.pontos.length - LIMITE)}</Text>}
        </View>
      ))}
      <Text style={estilos.legenda}>{contagem(grupos).map((c) => `${SINAL[c.estado]} ${c.frase}`).join('   ')}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.p },
  titulo: { fontFamily: fontes.titulo, fontSize: 16, color: cores.texto },
  grupo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ponto: { minWidth: 44, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, alignItems: 'center', backgroundColor: cores.neutroSuave },
  comErro: { backgroundColor: cores.alertaClaro },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  detalhe: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  legenda: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
});
