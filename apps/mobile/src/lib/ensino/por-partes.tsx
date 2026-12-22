import { type Exercicio } from '@mgb/contratos';
import { useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { ExercicioNaTela } from './exercicios';

/** Nota de uma parte que já deixa passar para a próxima. */
const PARTE_FIRME = 80;
const nada = () => undefined;

/** O que fazer depois de treinar uma parte da levada. A nota não é guardada. */
export function NotaDaParte({ nota, seguinte, aoSeguir, aviso }: { nota: number; seguinte: string; aoSeguir: () => void; aviso: string }) {
  const firme = nota >= PARTE_FIRME;
  return (
    <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
      <Texto forte>{`Nota ${nota}. ${firme ? 'Esta parte está firme.' : 'Repita esta parte antes de seguir.'}`}</Texto>
      {firme && <Botao titulo={`Seguir: ${seguinte}`} onPress={aoSeguir} />}
      <Texto suave>{aviso}</Texto>
    </View>
  );
}

/** Dentro de uma aula ou do treino de uma música: monta a levada parte por parte e volta ao exercício. */
export function TreinarPorPartes({ partes, aoVoltar }: { partes: { rotulo: string; ex: Exercicio }[]; aoVoltar: () => void }) {
  const [parte, setParte] = useState(0);
  const [nota, setNota] = useState<number | null>(null);
  const irPara = (n: number) => { setNota(null); if (n < partes.length) setParte(n); else aoVoltar(); };
  const { ex } = partes[parte]!;
  return (
    <>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.rotulo }))} valor={String(parte)} aoEscolher={(i) => irPara(Number(i))} />}
      <Texto>{ex.instrucao}</Texto>
      <ExercicioNaTela key={parte} ex={ex} aoTerminar={setNota} aoAparelho={nada} />
      {nota !== null && <NotaDaParte nota={nota} seguinte={partes[parte + 1]?.rotulo ?? 'a levada inteira'} aoSeguir={() => irPara(parte + 1)} aviso="A nota de uma parte não conta. Vale a da levada inteira." />}
      <Botao secundario titulo="Voltar para a levada inteira" onPress={aoVoltar} />
    </>
  );
}
