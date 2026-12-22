import type { Exercicio } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import type { Passada } from './exercicio-musica';
import { ExercicioNaTela } from './exercicios';

/** Peças comuns da aula e do treino de uma música: um exercício por vez, com a barra de progresso. */

/** Exercício que ficou sem nota conta como zero. */
export const mediaDasNotas = (notas: (number | null)[], total: number) =>
  Math.round(notas.reduce<number>((s, n) => s + (n ?? 0), 0) / Math.max(1, total));

/** `etapa`: -1 antes de começar, 0 a total-1 no exercício e total no resultado. */
export function BarraProgresso({ etapa, total }: { etapa: number; total: number }) {
  const feito = Math.max(0, Math.min(etapa + 1, total + 1)) / (total + 1);
  return (
    <View style={estilos.barra} accessibilityLabel={`Progresso: ${Math.round(feito * 100)}%`}>
      <View style={[estilos.cheio, { width: `${feito * 100}%` }]} />
    </View>
  );
}

/** Quem usa passa `key` diferente por exercício, para começar cada um do zero. */
export function CartaoExercicio({ ex, etapa, total, nota, aoTerminar, aoAparelho, aoPassar, aoAvancar }: {
  ex: Exercicio; etapa: number; total: number; nota: number | null;
  aoTerminar: (nota: number) => void; aoAparelho: (aparelho: string) => void; aoPassar?: (p: Passada) => void; aoAvancar: () => void;
}) {
  return (
    <Cartao titulo={`Exercício ${etapa + 1}`}>
      <Texto forte>{ex.instrucao}</Texto>
      <ExercicioNaTela ex={ex} aoTerminar={aoTerminar} aoAparelho={aoAparelho} aoPassar={aoPassar} />
      {nota !== null && (
        <>
          <Text style={estilos.nota}>{`Nota: ${nota}`}</Text>
          <Botao titulo={etapa + 1 < total ? 'Próximo exercício' : 'Ver resultado'} onPress={aoAvancar} />
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  barra: { height: 12, borderRadius: 999, backgroundColor: cores.primariaClara, overflow: 'hidden' },
  cheio: { height: '100%', backgroundColor: cores.primaria, borderRadius: 999 },
  nota: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto, textAlign: 'center', marginTop: espaco.p },
});
