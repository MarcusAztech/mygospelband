import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes, raio } from '../tema';

/** Onde a pessoa está na aula: entender, praticar, usar numa música e a conquista. */
export function EtapasDaAula({ etapa, exercicios }: { /** -1 é a explicação; o total de exercícios é o resultado. */ etapa: number; exercicios: Exercicio[] }) {
  const comMusica = exercicios.some(eTrecho);
  const passos = [tr('Entender'), tr('Praticar'), ...(comMusica ? [tr('Na música')] : []), tr('Conquista')];
  const atual = etapa < 0 ? 0 : etapa >= exercicios.length ? passos.length - 1 : eTrecho(exercicios[etapa]!) ? 2 : 1;
  return (
    <View style={estilos.linha} role="list" aria-label={tr('Etapas da aula')}>
      {passos.map((p, i) => (
        <View key={p} style={[estilos.passo, i < atual && estilos.feito, i === atual && estilos.agora]} role="listitem" aria-current={i === atual ? 'step' : undefined}>
          <Text style={[estilos.numero, i <= atual && estilos.claro]}>{i < atual ? '✓' : i + 1}</Text>
          <Text style={[estilos.nome, i <= atual && estilos.claro]} numberOfLines={1}>{p}</Text>
        </View>
      ))}
    </View>
  );
}

export const eTrecho = (e: Exercicio) => e.tipo === 'notas' && !!e.trecho;

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: 4 },
  passo: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: raio.campo, backgroundColor: cores.primariaClara },
  feito: { backgroundColor: cores.primaria, opacity: 0.7 },
  agora: { backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.tituloForte, fontSize: 16, color: cores.primariaTexto },
  nome: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.primariaTexto },
  claro: { color: cores.sobrePrimaria },
});
